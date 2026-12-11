export const PATTERNS = {
  FULL_NAME: /^[A-Za-z]+(?:[ '\-][A-Za-z]+)*$/,
  MOBILE_IN: /^\+91[6-9]\d{9}$/,
  GMAIL_EMAIL: /^[a-zA-Z0-9._%+-]+@gmail\.com$/,
  OTP: /^\d{6}$/,
};

export interface SignupFormState {
  fullName: string;
  mobile: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export function validateSignupForm(form: SignupFormState) {
  const errors: Partial<Record<keyof SignupFormState, string>> = {};
  const fullName = form.fullName.trim().replace(/\s+/g, ' ');
  const mobile = form.mobile.trim().replace(/\s+/g, '');
  const email = form.email.trim().toLowerCase();

  if (!fullName || fullName.length < 2 || !PATTERNS.FULL_NAME.test(fullName)) {
    errors.fullName = 'Full Name must contain only alphabetic characters (2–80 chars).';
  }

  if (!PATTERNS.MOBILE_IN.test(mobile)) {
    errors.mobile = 'Mobile Number must start with +91 followed by 10 digits (e.g., +919876543210).';
  }

  if (!PATTERNS.GMAIL_EMAIL.test(email)) {
    errors.email = 'Only @gmail.com email addresses are permitted.';
  }

  if (form.password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.';
  }

  if (form.password !== form.confirmPassword) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      fullName,
      mobile,
      email,
      password: form.password,
      confirmPassword: form.confirmPassword,
    },
  };
}
