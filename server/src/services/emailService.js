import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

let cachedTransporter = null;

function hasSmtpCredentials() {
  return (
    Boolean(env.gmailUser) &&
    Boolean(env.gmailAppPassword) &&
    !env.gmailUser.includes('your.institution') &&
    !env.gmailAppPassword.includes('xxxx_')
  );
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  cachedTransporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: env.gmailUser,
      pass: env.gmailAppPassword,
    },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
  });
  return cachedTransporter;
}

/**
 * Sends a 6-digit verification OTP to a student's @gmail.com address.
 * Falls back to a clear development console log only when SMTP credentials are not configured in non-production.
 */
export async function sendOtpEmail({ to, fullName, otp }) {
  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; background:#f8fafc; padding:32px 16px; color:#0f172a;">
      <div style="max-width:520px; margin:0 auto; background:#ffffff; border:1px solid #e2e8f0; border-radius:10px; overflow:hidden;">
        <div style="background:#0f172a; padding:20px 24px; color:#ffffff;">
          <p style="margin:0; font-size:12px; letter-spacing:0.08em; text-transform:uppercase; color:#94a3b8;">${env.emailFromName}</p>
          <h1 style="margin:6px 0 0; font-size:20px; font-weight:600;">Email Verification Code</h1>
        </div>
        <div style="padding:24px;">
          <p style="margin:0 0 12px; font-size:15px;">Hello ${fullName},</p>
          <p style="margin:0 0 20px; font-size:14px; line-height:1.6; color:#334155;">
            Use the 6-digit One-Time Password (OTP) below to verify your Gmail address and activate your examination account.
          </p>
          <div style="background:#f1f5f9; border:1px solid #cbd5e1; border-radius:8px; padding:16px; text-align:center; margin-bottom:20px;">
            <span style="font-family: 'Courier New', monospace; font-size:32px; font-weight:700; letter-spacing:8px; color:#0f172a;">${otp}</span>
          </div>
          <p style="margin:0; font-size:13px; color:#64748b;">
            This verification code expires in <strong>10 minutes</strong>. Do not share this code with anyone.
          </p>
        </div>
      </div>
    </div>
  `;

  if (env.brevoApiKey && env.brevoSenderEmail) {
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        sender: { name: env.emailFromName, email: env.brevoSenderEmail },
        to: [{ email: to, name: fullName }],
        subject: `${otp} is your ${env.emailFromName} verification code`,
        htmlContent: html,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      throw new Error(`Brevo email API failed (${response.status}): ${errBody}`);
    }

    return { deliveredVia: 'brevo-http' };
  }

  if (!hasSmtpCredentials()) {
    if (env.nodeEnv === 'production') {
      throw new Error('Gmail SMTP credentials (GMAIL_USER and GMAIL_APP_PASSWORD) are not configured.');
    }
    console.log(`\n[DEV OTP FALLBACK] Gmail SMTP not configured. Verification OTP for ${to}: ${otp}\n`);
    return { deliveredVia: 'console-dev' };
  }

  const transporter = getTransporter();
  await transporter.sendMail({
    from: `"${env.emailFromName}" <${env.gmailUser}>`,
    to,
    subject: `${otp} is your ${env.emailFromName} verification code`,
    text: `Hello ${fullName},\n\nYour 6-digit verification OTP is: ${otp}\nIt expires in 10 minutes.\n`,
    html,
  });

  return { deliveredVia: 'gmail-smtp' };
}
