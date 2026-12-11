'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, Camera, CheckCircle2, ArrowRight } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace('/dashboard');
    }
  }, [loading, user, router]);

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <span className="text-base font-semibold tracking-tight text-slate-900">
                Veritas Portal
              </span>
              <span className="hidden text-xs text-slate-500 sm:block">
                Institutional Examination System
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign In
            </Link>
            <Link
              href="/signup"
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:py-20">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-emerald-700">
            Verified Academic & Technical Assessments
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            High-trust online examinations with real-time AI proctoring.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Complete your registration with your verified @gmail.com address and +91 mobile number,
            pass the hardware readiness check, and take released assessments in a locked-down browser
            environment.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/signup"
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-medium text-white hover:bg-slate-800"
            >
              Create Student Account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Candidate Sign In
            </Link>
          </div>
        </div>

        <div className="mt-14 grid gap-5 sm:grid-cols-3">
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">OTP-Verified Identity</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Strict @gmail.com email OTP verification and +91 mobile validation before exam access.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Lock className="h-6 w-6 text-slate-800" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">Strict Browser Lockdown</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Fullscreen enforcement, tab-switch detection, and a 3-strike auto-submission policy.
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-6">
            <Camera className="h-6 w-6 text-slate-800" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">On-Device AI Proctoring</h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Real-time face presence, multi-face, and head-pose monitoring directly in your browser.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
