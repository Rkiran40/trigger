import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import {
  PATTERNS,
  normalizeEmail,
  normalizeMobile,
  validateSignupPayload,
} from '../utils/validators.js';
import { sendOtpEmail } from '../services/emailService.js';
import { signAuthToken } from '../middleware/auth.js';

const OTP_TTL_MS = 10 * 60 * 1000;
const OTP_RESEND_COOLDOWN_MS = 30 * 1000;

function generateSixDigitOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

function serializeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    mobile: user.mobile,
    email: user.email,
    role: user.role,
    isEmailVerified: user.isEmailVerified,
    createdAt: user.createdAt,
  };
}

export async function signup(req, res, next) {
  try {
    const { isValid, errors, sanitized } = validateSignupPayload(req.body);
    if (!isValid) {
      return res.status(400).json({
        message: Object.values(errors)[0],
        errors,
      });
    }

    const existingByEmail = await User.findOne({ email: sanitized.email });
    const existingByMobile = await User.findOne({ mobile: sanitized.mobile });

    if (existingByEmail && existingByEmail.isEmailVerified) {
      return res.status(409).json({
        message: 'An account with this @gmail.com email is already registered.',
        errors: { email: 'Email already registered.' },
      });
    }

    if (
      existingByMobile &&
      (!existingByEmail || String(existingByMobile._id) !== String(existingByEmail._id))
    ) {
      return res.status(409).json({
        message: 'An account with this +91 mobile number is already registered.',
        errors: { mobile: 'Mobile number already registered.' },
      });
    }

    const passwordHash = await bcrypt.hash(sanitized.password, 12);
    const otp = generateSixDigitOtp();
    const otpCodeHash = await bcrypt.hash(otp, 10);
    const now = new Date();
    const otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);

    let user;
    if (existingByEmail && !existingByEmail.isEmailVerified) {
      // Update pending unverified registration and issue fresh OTP
      existingByEmail.fullName = sanitized.fullName;
      existingByEmail.mobile = sanitized.mobile;
      existingByEmail.passwordHash = passwordHash;
      existingByEmail.otpCodeHash = otpCodeHash;
      existingByEmail.otpExpiresAt = otpExpiresAt;
      existingByEmail.otpLastSentAt = now;
      user = await existingByEmail.save();
    } else {
      user = await User.create({
        fullName: sanitized.fullName,
        mobile: sanitized.mobile,
        email: sanitized.email,
        passwordHash,
        role: 'student',
        isEmailVerified: false,
        otpCodeHash,
        otpExpiresAt,
        otpLastSentAt: now,
      });
    }

    const delivery = await sendOtpEmail({
      to: user.email,
      fullName: user.fullName,
      otp,
    });

    return res.status(201).json({
      message: 'Verification OTP sent to your @gmail.com address.',
      email: user.email,
      requiresVerification: true,
      deliveryMode: delivery.deliveredVia,
    });
  } catch (err) {
    next(err);
  }
}

export async function verifyOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const otp = String(req.body?.otp || '').trim();

    if (!PATTERNS.GMAIL_EMAIL.test(email)) {
      return res.status(400).json({ message: 'Valid @gmail.com email is required.' });
    }
    if (!PATTERNS.OTP.test(otp)) {
      return res.status(400).json({ message: 'OTP must be a 6-digit numeric code.' });
    }

    const user = await User.findOne({ email }).select('+otpCodeHash +otpExpiresAt');
    if (!user) {
      return res.status(404).json({ message: 'No account found for this email address.' });
    }

    if (user.isEmailVerified) {
      const token = signAuthToken(user);
      return res.json({
        message: 'Email is already verified.',
        token,
        user: serializeUser(user),
      });
    }

    if (!user.otpCodeHash || !user.otpExpiresAt || user.otpExpiresAt.getTime() < Date.now()) {
      return res.status(400).json({
        message: 'OTP has expired. Please request a new verification code.',
      });
    }

    const isMatch = await bcrypt.compare(otp, user.otpCodeHash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid 6-digit OTP. Please try again.' });
    }

    user.isEmailVerified = true;
    user.otpCodeHash = null;
    user.otpExpiresAt = null;
    await user.save();

    const token = signAuthToken(user);
    return res.json({
      message: 'Email verified successfully. Your account is now active.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function resendOtp(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    if (!PATTERNS.GMAIL_EMAIL.test(email)) {
      return res.status(400).json({ message: 'Valid @gmail.com email is required.' });
    }

    const user = await User.findOne({ email }).select('+otpLastSentAt');
    if (!user) {
      return res.status(404).json({ message: 'No account found for this email address.' });
    }

    if (user.isEmailVerified) {
      return res.status(400).json({ message: 'This email address is already verified.' });
    }

    if (user.otpLastSentAt && Date.now() - user.otpLastSentAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      const remaining = Math.ceil((OTP_RESEND_COOLDOWN_MS - (Date.now() - user.otpLastSentAt.getTime())) / 1000);
      return res.status(429).json({
        message: `Please wait ${remaining}s before requesting another OTP.`,
      });
    }

    const otp = generateSixDigitOtp();
    user.otpCodeHash = await bcrypt.hash(otp, 10);
    user.otpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    user.otpLastSentAt = new Date();
    await user.save();

    const delivery = await sendOtpEmail({
      to: user.email,
      fullName: user.fullName,
      otp,
    });

    return res.json({
      message: 'A new 6-digit OTP has been sent to your @gmail.com address.',
      deliveryMode: delivery.deliveredVia,
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const rawIdentifier = String(req.body?.identifier || '').trim();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!rawIdentifier || !password) {
      return res.status(400).json({ message: 'Email or +91 mobile number and password are required.' });
    }

    const isEmail = PATTERNS.GMAIL_EMAIL.test(rawIdentifier.toLowerCase());
    const isMobile = PATTERNS.MOBILE_IN.test(normalizeMobile(rawIdentifier));

    if (!isEmail && !isMobile) {
      return res.status(400).json({
        message: 'Enter a valid @gmail.com email address or +91 10-digit mobile number.',
      });
    }

    const query = isEmail
      ? { email: normalizeEmail(rawIdentifier) }
      : { mobile: normalizeMobile(rawIdentifier) };

    const user = await User.findOne(query).select('+passwordHash');
    if (!user || user.role !== 'student') {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return res.status(401).json({ message: 'Invalid credentials.' });
    }

    // Verification Gate: block unverified accounts and trigger OTP flow
    if (!user.isEmailVerified) {
      return res.status(403).json({
        message: 'Your @gmail.com address is not verified yet. Complete OTP verification to sign in.',
        requiresVerification: true,
        email: user.email,
      });
    }

    const token = signAuthToken(user);
    return res.json({
      message: 'Signed in successfully.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function adminLogin(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      return res.status(400).json({ message: 'Admin email and password are required.' });
    }

    const user = await User.findOne({ email, role: 'admin' }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid administrator credentials.' });
    }

    const passwordValid = await bcrypt.compare(password, user.passwordHash);
    if (!passwordValid) {
      return res.status(401).json({ message: 'Invalid administrator credentials.' });
    }

    const token = signAuthToken(user);
    return res.json({
      message: 'Administrator authenticated.',
      token,
      user: serializeUser(user),
    });
  } catch (err) {
    next(err);
  }
}

export async function getMe(req, res) {
  return res.json({ user: serializeUser(req.user) });
}
