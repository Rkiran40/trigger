'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShieldCheck,
  Clock,
  FileText,
  CheckCircle2,
  AlertTriangle,
  LogOut,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest } from '@/lib/api';
import { ReleasedAssessment } from '@/types';

export default function StudentDashboardPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const router = useRouter();
  const [assessments, setAssessments] = useState<ReleasedAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiRequest<{ assessments: ReleasedAssessment[] }>('/assessments/released')
      .then((res) => setAssessments(res.assessments))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load assessments.'))
      .finally(() => setLoading(false));
  }, [user]);

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading candidate portal...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-900 text-white">
              <ShieldCheck className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-900">Veritas Candidate Portal</p>
              <p className="text-xs text-slate-500">{user.fullName} • {user.email}</p>
            </div>
          </div>

          <button
            onClick={() => {
              logout();
              router.replace('/login');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="mb-6">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Released Assessments
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Only published assessments are listed below. Webcam, microphone, and fullscreen lockdown
            are required to begin.
          </p>
        </div>

        {error && (
          <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
            Loading available assessments...
          </div>
        ) : assessments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <FileText className="mx-auto h-8 w-8 text-slate-400" />
            <h2 className="mt-3 text-sm font-semibold text-slate-900">No released assessments</h2>
            <p className="mt-1 text-sm text-slate-500">
              Check back later once your administrator releases an examination.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {assessments.map((exam) => {
              const attempt = exam.attempt;
              const isCompleted = attempt && attempt.status !== 'IN_PROGRESS';

              return (
                <div
                  key={exam._id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h2 className="text-base font-semibold text-slate-900">{exam.title}</h2>
                      {isCompleted ? (
                        <span
                          className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            attempt.passed
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {attempt.passed ? 'PASSED' : 'NOT PASSED'}
                        </span>
                      ) : attempt?.status === 'IN_PROGRESS' ? (
                        <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                          IN PROGRESS
                        </span>
                      ) : (
                        <span className="shrink-0 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          READY
                        </span>
                      )}
                    </div>

                    <p className="mt-2 text-sm text-slate-600">{exam.description}</p>

                    <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                      <div>
                        <span className="block text-slate-400">Duration</span>
                        <span className="mt-0.5 inline-flex items-center gap-1 font-medium">
                          <Clock className="h-3 w-3" /> {exam.durationMinutes} min
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Questions</span>
                        <span className="mt-0.5 block font-medium">
                          {exam.questionCount} ({exam.totalMarks} pts)
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-400">Passing</span>
                        <span className="mt-0.5 block font-medium">{exam.passingScore}%</span>
                      </div>
                    </div>

                    {exam.negativeMarkingEnabled && (
                      <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-amber-700">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        Negative marking enabled (-{exam.negativeMarkRatio * 100}% per wrong answer)
                      </p>
                    )}
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    {isCompleted ? (
                      <div className="flex items-center justify-between">
                        <div className="text-xs text-slate-600">
                          Score:{' '}
                          <span className="font-mono font-semibold text-slate-900">
                            {attempt.score}/{attempt.maxScore} ({attempt.percentage}%)
                          </span>
                        </div>
                        <Link
                          href={`/results/${attempt._id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          View Result
                        </Link>
                      </div>
                    ) : (
                      <Link
                        href={`/exam/${exam._id}`}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
                      >
                        {attempt?.status === 'IN_PROGRESS'
                          ? 'Resume Proctored Exam'
                          : 'Start Proctored Exam'}
                        <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
