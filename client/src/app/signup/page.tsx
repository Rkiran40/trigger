'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, AlertCircle, MailCheck, ArrowRight } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { PATTERNS, SignupFormState, validateSignupForm } from '@/lib/validators';
import { useAuth } from '@/context/AuthContext';
import { StudentUser } from '@/types';

export default function SignupPage() {
  const router = useRouter();
  const { setSession } = useAuth();

  const [step, setStep] = useState<'FORM' | 'OTP'>('FORM');
  const [form, setForm] = useState<SignupFormState>({
    fullName: '',
    mobile: '+91',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<keyof SignupFormState, string>>>({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // OTP state
  const [otp, setOtp] = useState('');
  const [otpMessage, setOtpMessage] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    const validation = validateSignupForm(form);
    setFieldErrors(validation.errors);
    if (!validation.isValid) return;

    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; email: string }>('/auth/signup', {
        method: 'POST',
        body: JSON.stringify(validation.sanitized),
      });
      setForm((prev) => ({ ...prev, email: res.email }));
      setOtpMessage(res.message);
      setStep('OTP');
    } catch (err) {
      if (err instanceof ApiError && err.data?.errors) {
        setFieldErrors(err.data.errors as Partial<Record<keyof SignupFormState, string>>);
      }
      setServerError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError('');
    if (!PATTERNS.OTP.test(otp.trim())) {
      setServerError('Please enter the 6-digit numeric OTP sent to your Gmail.');
      return;
    }

    setVerifying(true);
    try {
      const res = await apiRequest<{ token: string; user: StudentUser }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.trim().toLowerCase(), otp: otp.trim() }),
      });
      setSession(res.token, res.user);
      router.replace('/dashboard');
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResendOtp = async () => {
    setServerError('');
    setOtpMessage('');
    setResending(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: form.email.trim().toLowerCase() }),
      });
      setOtpMessage(res.message);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Could not resend OTP.');
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-7 shadow-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-900 text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              {step === 'FORM' ? 'Candidate Registration' : 'Verify Your Gmail'}
            </h1>
            <p className="text-xs text-slate-500">Veritas Online Examination Portal</p>
          </div>
        </div>

        {serverError && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverError}</span>
          </div>
        )}

        {step === 'FORM' ? (
          <form onSubmit={handleSignupSubmit} className="space-y-4" noValidate>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Full Name (Alphabetic only)
              </label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g., Ananya Verma"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              {fieldErrors.fullName && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.fullName}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Mobile Number (+91 followed by 10 digits)
              </label>
              <input
                type="tel"
                required
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                placeholder="+919876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
              />
              {fieldErrors.mobile && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.mobile}</p>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email ID (@gmail.com only)
              </label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="candidate.name@gmail.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
              {fieldErrors.email && (
                <p className="mt-1 text-xs text-red-600">{fieldErrors.email}</p>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Password (min 8 chars)
                </label>
                <input
                  type="password"
                  required
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {fieldErrors.password && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.password}</p>
                )}
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Confirm Password
                </label>
                <input
                  type="password"
                  required
                  value={form.confirmPassword}
                  onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                {fieldErrors.confirmPassword && (
                  <p className="mt-1 text-xs text-red-600">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Sending Verification OTP...' : 'Continue & Send Gmail OTP'}
              <ArrowRight className="h-4 w-4" />
            </button>

            <p className="pt-2 text-center text-xs text-slate-600">
              Already registered?{' '}
              <Link href="/login" className="font-medium text-slate-900 underline">
                Sign in here
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-900">
              <div className="flex items-center gap-2 font-medium">
                <MailCheck className="h-4 w-4 text-emerald-700" />
                <span>{otpMessage || `6-digit OTP sent to ${form.email}`}</span>
              </div>
              <p className="mt-1 text-emerald-800">
                Enter the 6-digit code below to activate your account.
              </p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                6-Digit Email OTP
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-center font-mono text-lg tracking-[0.4em] focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={verifying}
              className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              {verifying ? 'Verifying OTP...' : 'Verify & Complete Registration'}
            </button>

            <div className="flex items-center justify-between pt-1 text-xs">
              <button
                type="button"
                onClick={() => setStep('FORM')}
                className="text-slate-600 hover:text-slate-900"
              >
                Edit registration details
              </button>
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resending}
                className="font-medium text-slate-900 underline disabled:opacity-50"
              >
                {resending ? 'Sending...' : 'Resend OTP'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
