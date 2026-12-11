'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  Camera,
  Mic,
  Maximize2,
  ShieldAlert,
  Clock,
  ChevronLeft,
  ChevronRight,
  Flag,
  LayoutGrid,
  X,
  AlertTriangle,
  CheckCircle2,
  Send,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { apiRequest, ApiError } from '@/lib/api';
import { AnswerEntry, ExamAttempt, ExamQuestion } from '@/types';
import { AiEventType, ProctorCamera } from '@/components/ProctorCamera';

interface StartAttemptResponse {
  assessment: {
    _id: string;
    title: string;
    description: string;
    durationMinutes: number;
    passingScore: number;
    negativeMarkingEnabled: boolean;
  };
  questions: ExamQuestion[];
  attempt: ExamAttempt;
}

export default function ExamEnginePage() {
  const { assessmentId } = useParams<{ assessmentId: string }>();
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  // Lobby & Hardware permissions
  const [phase, setPhase] = useState<'LOBBY' | 'ACTIVE' | 'LOCKED'>('LOBBY');
  const [mediaStream, setMediaStream] = useState<MediaStream | null>(null);
  const [permissionError, setPermissionError] = useState('');
  const [startingExam, setStartingExam] = useState(false);
  const lobbyVideoRef = useRef<HTMLVideoElement | null>(null);

  // Exam State
  const [assessmentTitle, setAssessmentTitle] = useState('');
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answersMap, setAnswersMap] = useState<Record<string, AnswerEntry>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Responsive Drawer
  const [paletteOpen, setPaletteOpen] = useState(false);

  // Lockdown & Strike Modal
  const [strikes, setStrikes] = useState(0);
  const [warningModal, setWarningModal] = useState<{
    title: string;
    message: string;
    strikeNumber: number;
    requiresFullscreen?: boolean;
  } | null>(null);
  const [aiToast, setAiToast] = useState<string | null>(null);

  const lastLockdownAtRef = useRef<number>(0);
  const lastAiLogAtRef = useRef<number>(0);
  const isFinalizingRef = useRef(false);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login');
    }
  }, [authLoading, user, router]);

  // Cleanup media stream on unmount
  useEffect(() => {
    return () => {
      if (mediaStream) {
        mediaStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [mediaStream]);

  useEffect(() => {
    if (lobbyVideoRef.current && mediaStream) {
      lobbyVideoRef.current.srcObject = mediaStream;
    }
  }, [mediaStream]);

  const requestHardwarePermissions = async () => {
    setPermissionError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: true,
      });
      setMediaStream(stream);
    } catch {
      setPermissionError(
        'Webcam and Microphone access are mandatory. Please allow both permissions in your browser settings and try again.'
      );
    }
  };

  const stopMediaAndFullscreen = useCallback(() => {
    if (mediaStream) {
      mediaStream.getTracks().forEach((t) => t.stop());
    }
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, [mediaStream]);

  const handleFinalizeSubmit = useCallback(
    async (reason: 'MANUAL_SUBMIT' | 'TIME_EXPIRED' | 'MAX_VIOLATIONS_EXCEEDED') => {
      if (!attempt || isFinalizingRef.current) return;
      isFinalizingRef.current = true;
      setSubmitting(true);
      try {
        await apiRequest(`/attempts/${attempt._id}/submit`, {
          method: 'POST',
          body: JSON.stringify({
            reason,
            answers: Object.values(answersMap),
          }),
        });
      } catch {
        // Even if already auto-submitted by server, proceed to locked result
      } finally {
        stopMediaAndFullscreen();
        setPhase('LOCKED');
        router.replace(`/results/${attempt._id}`);
      }
    },
    [attempt, answersMap, router, stopMediaAndFullscreen]
  );

  const handleStartExam = async () => {
    if (!mediaStream) {
      setPermissionError('Grant webcam and microphone permissions before starting.');
      return;
    }
    setStartingExam(true);
    setPermissionError('');

    try {
      // Force Fullscreen API
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }

      const data = await apiRequest<StartAttemptResponse>('/attempts/start', {
        method: 'POST',
        body: JSON.stringify({ assessmentId }),
      });

      setAssessmentTitle(data.assessment.title);
      setQuestions(data.questions);
      setAttempt(data.attempt);
      setStrikes(data.attempt.violationCount || 0);

      const initialAnswers: Record<string, AnswerEntry> = {};
      for (const q of data.questions) {
        initialAnswers[q._id] = {
          questionId: q._id,
          selectedOptionIndex: null,
          markedForReview: false,
        };
      }
      for (const saved of data.attempt.answers || []) {
        initialAnswers[saved.questionId] = saved;
      }
      setAnswersMap(initialAnswers);

      const remaining = Math.max(
        0,
        Math.floor((new Date(data.attempt.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      setPhase('ACTIVE');
    } catch (err) {
      if (err instanceof ApiError && err.data?.locked && err.data?.attemptId) {
        stopMediaAndFullscreen();
        router.replace(`/results/${err.data.attemptId}`);
        return;
      }
      setPermissionError(err instanceof Error ? err.message : 'Could not start exam.');
    } finally {
      setStartingExam(false);
    }
  };

  // Countdown timer
  useEffect(() => {
    if (phase !== 'ACTIVE' || !attempt) return;
    const interval = setInterval(() => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(attempt.expiresAt).getTime() - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        handleFinalizeSubmit('TIME_EXPIRED');
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [phase, attempt, handleFinalizeSubmit]);

  // Log Lockdown Violation & Enforce 3-Strike System
  const triggerLockdownViolation = useCallback(
    async (
      eventType:
        | 'FULLSCREEN_EXIT'
        | 'TAB_SWITCH'
        | 'WINDOW_BLUR'
        | 'CONTEXT_MENU_ATTEMPT'
        | 'SHORTCUT_BLOCKED',
      details: string,
      requiresFullscreen = false
    ) => {
      if (phase !== 'ACTIVE' || !attempt || isFinalizingRef.current) return;

      // Debounce rapid simultaneous blur + visibilitychange events
      const now = Date.now();
      if (now - lastLockdownAtRef.current < 800) return;
      lastLockdownAtRef.current = now;

      try {
        const res = await apiRequest<{
          violationCount: number;
          autoSubmitted: boolean;
        }>('/proctoring/log', {
          method: 'POST',
          body: JSON.stringify({
            attemptId: attempt._id,
            category: 'LOCKDOWN',
            eventType,
            severity: 'STRIKE',
            details,
            countAsStrike: true,
            clientTimestamp: new Date().toISOString(),
          }),
        });

        setStrikes(res.violationCount);

        if (res.autoSubmitted || res.violationCount >= 3) {
          isFinalizingRef.current = true;
          stopMediaAndFullscreen();
          setPhase('LOCKED');
          router.replace(`/results/${attempt._id}`);
          return;
        }

        setWarningModal({
          title: `Security Violation (${res.violationCount}/3)`,
          message: details,
          strikeNumber: res.violationCount,
          requiresFullscreen,
        });
      } catch {
        // Ignore network error during strike logging
      }
    },
    [phase, attempt, router, stopMediaAndFullscreen]
  );

  // Browser Lockdown Listeners
  useEffect(() => {
    if (phase !== 'ACTIVE') return;

    const onFullscreenChange = () => {
      if (!document.fullscreenElement) {
        triggerLockdownViolation(
          'FULLSCREEN_EXIT',
          'You exited fullscreen mode. Return to fullscreen immediately to continue.',
          true
        );
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        triggerLockdownViolation(
          'TAB_SWITCH',
          'Tab switching or minimizing the browser is strictly prohibited.'
        );
      }
    };

    const onWindowBlur = () => {
      triggerLockdownViolation(
        'WINDOW_BLUR',
        'Window focus lost. Switching to another application is recorded as a violation.'
      );
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      triggerLockdownViolation(
        'CONTEXT_MENU_ATTEMPT',
        'Right-click context menu is disabled during the examination.'
      );
    };

    const onCopyPaste = (e: ClipboardEvent) => {
      e.preventDefault();
      triggerLockdownViolation(
        'SHORTCUT_BLOCKED',
        'Copy/Paste actions are disabled during the examination.'
      );
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const isDevTools =
        e.key === 'F12' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && ['i', 'j', 'c'].includes(key)) ||
        ((e.ctrlKey || e.metaKey) && ['u', 'c', 'v', 'x'].includes(key));

      if (isDevTools) {
        e.preventDefault();
        triggerLockdownViolation(
          'SHORTCUT_BLOCKED',
          `Blocked keyboard shortcut (${e.key}) detected.`
        );
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    document.addEventListener('contextmenu', onContextMenu);
    document.addEventListener('copy', onCopyPaste);
    document.addEventListener('paste', onCopyPaste);
    document.addEventListener('cut', onCopyPaste);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onWindowBlur);
      document.removeEventListener('contextmenu', onContextMenu);
      document.removeEventListener('copy', onCopyPaste);
      document.removeEventListener('paste', onCopyPaste);
      document.removeEventListener('cut', onCopyPaste);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [phase, triggerLockdownViolation]);

  // AI Proctoring Anomaly Handler
  const handleAiAnomaly = useCallback(
    async (eventType: AiEventType, details: string) => {
      if (phase !== 'ACTIVE' || !attempt || isFinalizingRef.current) return;
      const now = Date.now();
      if (now - lastAiLogAtRef.current < 4000) return;
      lastAiLogAtRef.current = now;

      setAiToast(details);
      setTimeout(() => setAiToast(null), 3500);

      try {
        await apiRequest('/proctoring/log', {
          method: 'POST',
          body: JSON.stringify({
            attemptId: attempt._id,
            category: 'AI_PROCTOR',
            eventType,
            severity: 'WARNING',
            details,
            countAsStrike: false,
            clientTimestamp: new Date().toISOString(),
          }),
        });
      } catch {
        // Ignore transient network error
      }
    },
    [phase, attempt]
  );

  const selectOption = async (questionId: string, optionIndex: number | null) => {
    const prev = answersMap[questionId] || {
      questionId,
      selectedOptionIndex: null,
      markedForReview: false,
    };
    const nextEntry = { ...prev, selectedOptionIndex: optionIndex };
    setAnswersMap((m) => ({ ...m, [questionId]: nextEntry }));

    if (attempt) {
      apiRequest(`/attempts/${attempt._id}/answer`, {
        method: 'PATCH',
        body: JSON.stringify(nextEntry),
      }).catch(() => {});
    }
  };

  const toggleMarkForReview = async (questionId: string) => {
    const prev = answersMap[questionId] || {
      questionId,
      selectedOptionIndex: null,
      markedForReview: false,
    };
    const nextEntry = { ...prev, markedForReview: !prev.markedForReview };
    setAnswersMap((m) => ({ ...m, [questionId]: nextEntry }));

    if (attempt) {
      apiRequest(`/attempts/${attempt._id}/answer`, {
        method: 'PATCH',
        body: JSON.stringify(nextEntry),
      }).catch(() => {});
    }
  };

  const formatTimer = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  if (authLoading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading examination environment...
      </div>
    );
  }

  // LOBBY PHASE
  if (phase === 'LOBBY') {
    return (
      <div className="min-h-screen bg-slate-100 px-4 py-10">
        <div className="mx-auto max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-xl font-semibold text-slate-900">
            Pre-Examination Hardware & Lockdown Check
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete the verification steps below before entering fullscreen examination mode.
          </p>

          {permissionError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {permissionError}
            </div>
          )}

          <div className="mt-6 grid gap-6 sm:grid-cols-2">
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-900 aspect-video flex items-center justify-center">
              {mediaStream ? (
                <video
                  ref={lobbyVideoRef}
                  autoPlay
                  muted
                  playsInline
                  className="h-full w-full object-cover -scale-x-100"
                />
              ) : (
                <div className="p-4 text-center text-xs text-slate-400">
                  <Camera className="mx-auto mb-2 h-6 w-6" />
                  Webcam preview will appear here
                </div>
              )}
            </div>

            <div className="space-y-3 text-xs text-slate-700">
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3">
                <Camera className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                <div>
                  <p className="font-semibold text-slate-900">Webcam & AI Proctoring</p>
                  <p className="text-slate-500">Monitors face presence and head pose locally.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3">
                <Mic className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                <div>
                  <p className="font-semibold text-slate-900">Microphone Permission</p>
                  <p className="text-slate-500">Required for environment verification.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 p-3">
                <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                <div>
                  <p className="font-semibold text-slate-900">3-Strike Browser Lockdown</p>
                  <p className="text-slate-500">
                    Exiting fullscreen, switching tabs, or right-click triggers a strike. 3 strikes
                    auto-submit your exam.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            {!mediaStream ? (
              <button
                onClick={requestHardwarePermissions}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800"
              >
                <Camera className="h-4 w-4" />
                Grant Camera & Microphone Access
              </button>
            ) : (
              <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                Camera & Microphone Ready
              </div>
            )}

            <button
              onClick={handleStartExam}
              disabled={!mediaStream || startingExam}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Maximize2 className="h-4 w-4" />
              {startingExam ? 'Starting Exam...' : 'Enter Fullscreen & Begin Exam'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];
  const currentAnswer = currentQuestion ? answersMap[currentQuestion._id] : undefined;
  const answeredCount = Object.values(answersMap).filter(
    (a) => a.selectedOptionIndex !== null
  ).length;

  const PaletteGrid = () => (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>Answered: {answeredCount}/{questions.length}</span>
      </div>
      <div className="grid grid-cols-5 gap-2">
        {questions.map((q, idx) => {
          const ans = answersMap[q._id];
          const isCurrent = idx === currentIndex;
          const isAnswered = ans?.selectedOptionIndex !== null && ans?.selectedOptionIndex !== undefined;
          const isMarked = ans?.markedForReview;

          return (
            <button
              key={q._id}
              onClick={() => {
                setCurrentIndex(idx);
                setPaletteOpen(false);
              }}
              className={`h-9 rounded-lg font-mono text-xs font-semibold transition-colors ${
                isCurrent
                  ? 'bg-slate-900 text-white ring-2 ring-slate-900 ring-offset-1'
                  : isMarked
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : isAnswered
                      ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                      : 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
              }`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 select-none">
      {/* Top Exam Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white px-4 py-3">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="truncate text-sm font-semibold text-slate-900 sm:text-base">
              {assessmentTitle}
            </h1>
            <p className="text-xs text-slate-500">
              Question {currentIndex + 1} of {questions.length}
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                strikes > 0
                  ? 'bg-red-50 text-red-700 border border-red-200'
                  : 'bg-slate-100 text-slate-700'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Strikes: {strikes}/3
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-xs font-semibold sm:text-sm ${
                secondsLeft <= 120
                  ? 'bg-red-600 text-white'
                  : 'bg-slate-900 text-white'
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {formatTimer(secondsLeft)}
            </span>

            <button
              onClick={() => setPaletteOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 lg:hidden"
            >
              <LayoutGrid className="h-4 w-4" />
              Palette
            </button>
          </div>
        </div>
      </header>

      {/* AI Toast */}
      {aiToast && (
        <div className="fixed bottom-4 left-4 z-40 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-900 shadow-lg">
          <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
          <span>{aiToast}</span>
        </div>
      )}

      {/* Main Responsive Exam Layout */}
      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 lg:grid-cols-12">
        {/* Question Area */}
        <section className="space-y-5 lg:col-span-8 xl:col-span-9">
          {currentQuestion && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-7">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 text-xs text-slate-500">
                <span className="font-mono font-semibold text-slate-700">
                  QUESTION {currentIndex + 1}
                </span>
                <span>{currentQuestion.marks} Marks</span>
              </div>

              <p className="mt-4 text-base font-medium leading-relaxed text-slate-900">
                {currentQuestion.questionText}
              </p>

              {currentQuestion.imageUrl && (
                <div className="mt-4 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <img
                    src={currentQuestion.imageUrl}
                    alt="Question diagram"
                    className="max-h-72 w-auto mx-auto object-contain"
                  />
                </div>
              )}

              <div className="mt-6 space-y-3">
                {currentQuestion.options.map((opt, idx) => {
                  const selected = currentAnswer?.selectedOptionIndex === idx;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => selectOption(currentQuestion._id, idx)}
                      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3.5 text-left text-sm transition-colors ${
                        selected
                          ? 'border-slate-900 bg-slate-900 text-white'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md font-mono text-xs font-semibold ${
                          selected
                            ? 'bg-white text-slate-900'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1">{opt}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => selectOption(currentQuestion._id, null)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Clear Response
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleMarkForReview(currentQuestion._id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium ${
                      currentAnswer?.markedForReview
                        ? 'border-amber-300 bg-amber-50 text-amber-800'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <Flag className="h-3.5 w-3.5" />
                    {currentAnswer?.markedForReview ? 'Marked' : 'Mark for Review'}
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentIndex === 0}
                    onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" /> Previous
                  </button>

                  {currentIndex < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleFinalizeSubmit('MANUAL_SUBMIT')}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-60"
                    >
                      <Send className="h-3.5 w-3.5" />
                      {submitting ? 'Submitting...' : 'Submit Exam'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Compact Mobile/Tablet Proctor Preview */}
          <div className="lg:hidden max-w-xs">
            <ProctorCamera
              stream={mediaStream}
              active={phase === 'ACTIVE'}
              onAnomaly={handleAiAnomaly}
            />
          </div>
        </section>

        {/* Desktop Right Sidebar: Proctor Camera + Question Palette */}
        <aside className="hidden space-y-5 lg:block lg:col-span-4 xl:col-span-3">
          <ProctorCamera
            stream={mediaStream}
            active={phase === 'ACTIVE'}
            onAnomaly={handleAiAnomaly}
          />

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-600">
              Question Palette
            </h2>
            <PaletteGrid />
            <button
              type="button"
              disabled={submitting}
              onClick={() => handleFinalizeSubmit('MANUAL_SUBMIT')}
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              {submitting ? 'Submitting...' : 'Finish & Submit Exam'}
            </button>
          </div>
        </aside>
      </main>

      {/* Mobile/Tablet Collapsible Question Palette Drawer */}
      {paletteOpen && (
        <div className="fixed inset-0 z-50 flex justify-end lg:hidden">
          <div className="fixed inset-0 bg-slate-950/50" onClick={() => setPaletteOpen(false)} />
          <div className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col justify-between bg-white p-5 shadow-xl">
            <div>
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">Question Palette</h2>
                <button
                  onClick={() => setPaletteOpen(false)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <PaletteGrid />
            </div>

            <button
              type="button"
              disabled={submitting}
              onClick={() => handleFinalizeSubmit('MANUAL_SUBMIT')}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <Send className="h-3.5 w-3.5" />
              Finish & Submit Exam
            </button>
          </div>
        </div>
      )}

      {/* Strike Warning Modal */}
      {warningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4">
          <div className="w-full max-w-md rounded-xl border border-red-200 bg-white p-6 shadow-2xl">
            <div className="flex items-center gap-3 text-red-700">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-red-100">
                <ShieldAlert className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold">{warningModal.title}</h3>
                <p className="text-xs text-red-600">
                  3 violations will automatically submit and lock your exam.
                </p>
              </div>
            </div>

            <p className="mt-4 text-sm text-slate-700">{warningModal.message}</p>

            <div className="mt-6 flex justify-end">
              <button
                onClick={async () => {
                  if (warningModal.requiresFullscreen && !document.fullscreenElement) {
                    await document.documentElement.requestFullscreen().catch(() => {});
                  }
                  setWarningModal(null);
                }}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
              >
                {warningModal.requiresFullscreen ? 'Re-Enter Fullscreen & Continue' : 'Acknowledge'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
