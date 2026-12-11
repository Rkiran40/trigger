import React, { useEffect, useState } from 'react';
import {
  RefreshCw,
  ShieldAlert,
  Eye,
  X,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Radio,
} from 'lucide-react';
import { Assessment, AttemptRecord, ProctorLogEntry } from '../types';
import { apiRequest } from '../lib/api';

export function ProctoringDashboardPage() {
  const [attempts, setAttempts] = useState<AttemptRecord[]>([]);
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [selectedAssessment, setSelectedAssessment] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Detail modal
  const [activeAttempt, setActiveAttempt] = useState<AttemptRecord | null>(null);
  const [attemptLogs, setAttemptLogs] = useState<ProctorLogEntry[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  const fetchDashboard = async (silent = false) => {
    if (!silent) setRefreshing(true);
    try {
      const params = new URLSearchParams();
      if (selectedAssessment) params.set('assessmentId', selectedAssessment);
      if (selectedStatus) params.set('status', selectedStatus);
      const query = params.toString() ? `?${params.toString()}` : '';

      const [attemptRes, assessmentRes] = await Promise.all([
        apiRequest<{ attempts: AttemptRecord[] }>(`/attempts${query}`),
        apiRequest<{ assessments: Assessment[] }>('/assessments'),
      ]);
      setAttempts(attemptRes.attempts);
      setAssessments(assessmentRes.assessments);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, [selectedAssessment, selectedStatus]);

  // Live proctoring polling every 8s
  useEffect(() => {
    const timer = setInterval(() => {
      fetchDashboard(true);
    }, 8000);
    return () => clearInterval(timer);
  }, [selectedAssessment, selectedStatus]);

  const openLogInspector = async (attempt: AttemptRecord) => {
    setActiveAttempt(attempt);
    setLoadingLogs(true);
    try {
      const res = await apiRequest<{ attempt: AttemptRecord; logs: ProctorLogEntry[] }>(
        `/attempts/${attempt._id}`
      );
      setAttemptLogs(res.logs);
    } finally {
      setLoadingLogs(false);
    }
  };

  const totalAttempts = attempts.length;
  const activeSessions = attempts.filter((a) => a.status === 'IN_PROGRESS').length;
  const autoSubmittedCount = attempts.filter((a) => a.autoSubmitted).length;
  const flaggedCount = attempts.filter((a) => a.violationCount > 0 || a.aiAnomalyCount > 0).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Live Proctoring & Results
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
              <Radio className="h-3 w-3 animate-pulse" />
              Live Feed
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Monitor active sessions, student scores, AI proctoring anomalies, and lockdown strikes.
          </p>
        </div>

        <button
          onClick={() => fetchDashboard(false)}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh Now
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Attempts</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{totalAttempts}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Active Sessions</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{activeSessions}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Flagged Sessions</p>
          <p className="mt-1 text-2xl font-semibold text-amber-700">{flaggedCount}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Auto-Submitted</p>
          <p className="mt-1 text-2xl font-semibold text-red-700">{autoSubmittedCount}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <select
          value={selectedAssessment}
          onChange={(e) => setSelectedAssessment(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          <option value="">All Assessments</option>
          {assessments.map((a) => (
            <option key={a._id} value={a._id}>
              {a.title}
            </option>
          ))}
        </select>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
        >
          <option value="">All Statuses</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="SUBMITTED">Submitted</option>
          <option value="AUTO_SUBMITTED">Auto-Submitted</option>
        </select>
      </div>

      {/* Results Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">Loading attempts...</div>
        ) : attempts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No student attempts recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-4 py-3">Assessment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Score</th>
                  <th className="px-4 py-3">Strikes & AI Logs</th>
                  <th className="px-4 py-3 text-right">Audit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {attempts.map((a) => (
                  <tr key={a._id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{a.studentId?.fullName || 'Unknown'}</p>
                      <p className="text-xs text-slate-500">{a.studentId?.email}</p>
                      <p className="font-mono text-xs text-slate-400">{a.studentId?.mobile}</p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-700">
                      <p className="font-medium">{a.assessmentId?.title || 'Assessment'}</p>
                      <p className="text-xs text-slate-400">
                        Started {new Date(a.startedAt).toLocaleString()}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      {a.status === 'IN_PROGRESS' ? (
                        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                          LIVE
                        </span>
                      ) : a.autoSubmitted ? (
                        <div>
                          <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">
                            <AlertTriangle className="h-3 w-3" /> AUTO-SUBMITTED
                          </span>
                          <p className="mt-1 text-xs text-red-600">{a.submissionReason}</p>
                        </div>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                          SUBMITTED
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      {a.status === 'IN_PROGRESS' ? (
                        <span className="text-xs text-slate-400">Pending submission</span>
                      ) : (
                        <div>
                          <div className="flex items-center gap-1.5 font-mono text-sm font-semibold text-slate-900">
                            {a.score} / {a.maxScore} ({a.percentage}%)
                            {a.passed ? (
                              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                            ) : (
                              <XCircle className="h-4 w-4 text-red-600" />
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {a.correctCount}✓ {a.incorrectCount}✗ {a.unansweredCount}—
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5 text-xs">
                        <span
                          className={`rounded px-2 py-0.5 font-medium ${
                            a.violationCount >= 3
                              ? 'bg-red-100 text-red-800'
                              : a.violationCount > 0
                                ? 'bg-amber-100 text-amber-800'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          Strikes: {a.violationCount}/3
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                          Tab/Blur: {a.proctorSummary?.tabSwitches ?? 0}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                          No Face: {a.proctorSummary?.faceMissing ?? 0}
                        </span>
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-700">
                          Multi-Face: {a.proctorSummary?.multipleFaces ?? 0}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => openLogInspector(a)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Logs ({a.proctorSummary?.totalLogs ?? 0})
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Violation Timeline Modal */}
      {activeAttempt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Proctoring Audit Trail — {activeAttempt.studentId?.fullName}
                </h3>
                <p className="text-xs text-slate-500">
                  {activeAttempt.assessmentId?.title} • Strikes: {activeAttempt.violationCount}/3 • AI Anomalies: {activeAttempt.aiAnomalyCount}
                </p>
              </div>
              <button
                onClick={() => setActiveAttempt(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loadingLogs ? (
                <p className="text-sm text-slate-500">Loading timeline...</p>
              ) : attemptLogs.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
                  Clean session — no violations or AI proctoring anomalies recorded.
                </div>
              ) : (
                <div className="space-y-3">
                  {attemptLogs.map((log) => (
                    <div
                      key={log._id}
                      className={`rounded-lg border p-3.5 ${
                        log.severity === 'CRITICAL' || log.severity === 'STRIKE'
                          ? 'border-red-200 bg-red-50/70'
                          : 'border-amber-200 bg-amber-50/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <ShieldAlert
                            className={`h-4 w-4 ${
                              log.severity === 'WARNING' ? 'text-amber-600' : 'text-red-600'
                            }`}
                          />
                          <span className="font-mono text-xs font-semibold text-slate-900">
                            {log.eventType}
                          </span>
                          <span className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 border border-slate-200">
                            {log.category}
                          </span>
                          {log.strikeNumber && (
                            <span className="rounded bg-red-600 px-2 py-0.5 text-[11px] font-semibold text-white">
                              Strike {log.strikeNumber}/3
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-xs text-slate-500">
                          {new Date(log.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      {log.details && (
                        <p className="mt-1.5 text-xs text-slate-700">{log.details}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
