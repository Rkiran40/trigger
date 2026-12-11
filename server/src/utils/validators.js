/**
 * Strict validation patterns shared across authentication and assessment APIs.
 */
export const PATTERNS = {
  // Alphabetic characters with single spaces, hyphens, or apostrophes (2–80 chars)
  FULL_NAME: /^[A-Za-z]+(?:[ '\-][A-Za-z]+)*$/,
  // Strictly +91 followed by 10 digits starting with 6-9
  MOBILE_IN: /^\+91[6-9]\d{9}$/,
  // Strictly @gmail.com addresses
  GMAIL_EMAIL: /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
  // 6-digit numeric OTP
  OTP: /^\d{6}$/,
};

export function normalizeName(name = '') {
  return String(name).trim().replace(/\s+/g, ' ');
}

export function normalizeEmail(email = '') {
  return String(email).trim().toLowerCase();
}

export function normalizeMobile(mobile = '') {
  return String(mobile).trim().replace(/\s+/g, '');
}

export function validateSignupPayload(body = {}) {
  const errors = {};
  const fullName = normalizeName(body.fullName);
  const mobile = normalizeMobile(body.mobile);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const confirmPassword = typeof body.confirmPassword === 'string' ? body.confirmPassword : '';

  if (!fullName || fullName.length < 2 || fullName.length > 80 || !PATTERNS.FULL_NAME.test(fullName)) {
    errors.fullName = 'Full Name must contain only alphabetic characters (2–80 characters).';
  }

  if (!PATTERNS.MOBILE_IN.test(mobile)) {
    errors.mobile = 'Mobile Number must start with +91 followed by a valid 10-digit Indian number.';
  }

  if (!PATTERNS.GMAIL_EMAIL.test(email)) {
    errors.email = 'Email ID must be a valid @gmail.com address.';
  }

  if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  if (password !== confirmPassword) {
    errors.confirmPassword = 'Password and Confirm Password must match.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: { fullName, mobile, email, password },
  };
}
