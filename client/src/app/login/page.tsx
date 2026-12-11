'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ShieldCheck, AlertCircle, MailCheck } from 'lucide-react';
import { apiRequest, ApiError } from '@/lib/api';
import { PATTERNS } from '@/lib/validators';
import { useAuth } from '@/context/AuthContext';
import { StudentUser } from '@/types';

export default function LoginPage() {
  const router = useRouter();
  const { setSession } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Verification Gate state
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [otpInfo, setOtpInfo] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const res = await apiRequest<{ token: string; user: StudentUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      setSession(res.token, res.user);
      router.replace('/dashboard');
    } catch (err) {
      if (err instanceof ApiError && err.status === 403 && err.data?.requiresVerification) {
        const unverifiedEmail = String(err.data.email || '');
        setPendingEmail(unverifiedEmail);
        setOtpInfo('Your @gmail.com address is not verified yet. Enter your OTP or request a new one.');
      }
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingEmail) return;
    setError('');

    if (!PATTERNS.OTP.test(otp.trim())) {
      setError('Enter a valid 6-digit OTP.');
      return;
    }

    setVerifying(true);
    try {
      const res = await apiRequest<{ token: string; user: StudentUser }>('/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail, otp: otp.trim() }),
      });
      setSession(res.token, res.user);
      router.replace('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    if (!pendingEmail) return;
    setError('');
    setResending(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/resend-otp', {
        method: 'POST',
        body: JSON.stringify({ email: pendingEmail }),
      });
      setOtpInfo(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend OTP.');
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
              {pendingEmail ? 'Email Verification Required' : 'Candidate Sign In'}
            </h1>
            <p className="text-xs text-slate-500">Veritas Online Examination Portal</p>
          </div>
        </div>

        {error && (
          <div className="mb-5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!pendingEmail ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                @gmail.com Email or +91 Mobile Number
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="name@gmail.com or +919876543210"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>

            <p className="pt-2 text-center text-xs text-slate-600">
              New candidate?{' '}
              <Link href="/signup" className="font-medium text-slate-900 underline">
                Register with Gmail & +91 Mobile
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-medium">
                <MailCheck className="h-4 w-4 text-amber-700" />
                <span>{pendingEmail}</span>
              </div>
              <p className="mt-1">{otpInfo}</p>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">6-Digit OTP</label>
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
              {verifying ? 'Verifying...' : 'Verify OTP & Sign In'}
            </button>

            <div className="flex items-center justify-between text-xs">
              <button
                type="button"
                onClick={() => {
                  setPendingEmail(null);
                  setError('');
                }}
                className="text-slate-600 hover:text-slate-900"
              >
                Back to Sign In
              </button>
              <button
                type="button"
                onClick={handleResend}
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
