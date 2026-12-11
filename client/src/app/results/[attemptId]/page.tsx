'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, XCircle, AlertTriangle, ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';

interface AttemptDetail {
  _id: string;
  status: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  violationCount: number;
  aiAnomalyCount: number;
  autoSubmitted: boolean;
  submissionReason: string | null;
  submittedAt: string | null;
  assessmentId: {
    title: string;
    passingScore: number;
  };
}

export default function ResultPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [attempt, setAttempt] = useState<AttemptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user || !attemptId) return;
    apiRequest<{ attempt: AttemptDetail }>(`/attempts/my/${attemptId}`)
      .then((res) => setAttempt(res.attempt))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load result.'))
      .finally(() => setLoading(false));
  }, [user, attemptId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading examination result...
      </div>
    );
  }

  if (error || !attempt) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <p className="text-sm text-red-600">{error || 'Result not found.'}</p>
        <Link href="/dashboard" className="mt-4 inline-block text-sm font-medium text-slate-900 underline">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-10">
      <div className="mx-auto max-w-2xl space-y-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Assessments
        </Link>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Examination Result
              </p>
              <h1 className="mt-1 text-xl font-semibold text-slate-900">
                {attempt.assessmentId?.title}
              </h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                attempt.passed
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {attempt.passed ? (
                <>
                  <CheckCircle2 className="h-4 w-4" /> PASSED
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4" /> NOT PASSED
                </>
              )}
            </span>
          </div>

          {attempt.autoSubmitted && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Session Auto-Submitted</p>
                <p className="text-xs text-red-700">
                  Reason: {attempt.submissionReason || 'Policy/Timer Triggered'}
                </p>
              </div>
            </div>
          )}

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Final Score</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {attempt.score} <span className="text-sm font-normal text-slate-500">/ {attempt.maxScore}</span>
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Percentage</p>
              <p className="mt-1 font-mono text-2xl font-bold text-slate-900">
                {attempt.percentage}%
              </p>
            </div>
            <div className="rounded-lg bg-slate-50 p-4">
              <p className="text-xs text-slate-500">Accuracy Breakdown</p>
              <p className="mt-1 text-sm font-medium text-slate-800">
                {attempt.correctCount} Correct • {attempt.incorrectCount} Wrong • {attempt.unansweredCount} Skipped
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 px-4 py-3 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <ShieldAlert className="h-4 w-4 text-slate-500" />
              Lockdown Strikes: <strong>{attempt.violationCount}/3</strong> • AI Anomalies:{' '}
              <strong>{attempt.aiAnomalyCount}</strong>
            </span>
            {attempt.submittedAt && (
              <span>Submitted {new Date(attempt.submittedAt).toLocaleString()}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
