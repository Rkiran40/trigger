import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Clock,
  CheckCircle2,
  FileEdit,
  Trash2,
  Send,
  Archive,
  BookOpen,
  Users,
  X,
} from 'lucide-react';
import { Assessment } from '../types';
import { apiRequest } from '../lib/api';

export function AssessmentsPage() {
  const navigate = useNavigate();
  const [assessments, setAssessments] = useState<Assessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'RELEASED' | 'DRAFT'>('ALL');
  const [showCreateModal, setShowCreateModal] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(30);
  const [passingScore, setPassingScore] = useState(40);
  const [negativeMarkingEnabled, setNegativeMarkingEnabled] = useState(false);
  const [negativeMarkRatio, setNegativeMarkRatio] = useState(0.25);
  const [creating, setCreating] = useState(false);

  const loadAssessments = async () => {
    try {
      setError('');
      const data = await apiRequest<{ assessments: Assessment[] }>('/assessments');
      setAssessments(data.assessments);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessments.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssessments();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError('');
    try {
      const res = await apiRequest<{ assessment: Assessment }>('/assessments', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          durationMinutes: Number(durationMinutes),
          passingScore: Number(passingScore),
          negativeMarkingEnabled,
          negativeMarkRatio: Number(negativeMarkRatio),
        }),
      });
      setShowCreateModal(false);
      navigate(`/assessments/${res.assessment._id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create assessment.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleRelease = async (item: Assessment) => {
    try {
      setError('');
      const nextStatus = item.status === 'RELEASED' ? 'DRAFT' : 'RELEASED';
      await apiRequest(`/assessments/${item._id}/release`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      await loadAssessments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update release status.');
    }
  };

  const handleDelete = async (item: Assessment) => {
    if (!window.confirm(`Delete "${item.title}" and all of its questions?`)) return;
    try {
      await apiRequest(`/assessments/${item._id}`, { method: 'DELETE' });
      await loadAssessments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete assessment.');
    }
  };

  const filtered = assessments.filter((a) => (filter === 'ALL' ? true : a.status === filter));

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Assessments</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create exams, configure marking policies, and control release visibility for students.
          </p>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          New Assessment
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(['ALL', 'RELEASED', 'DRAFT'] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              filter === tab
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            {tab === 'ALL' ? 'All Assessments' : tab === 'RELEASED' ? 'Released (Live)' : 'Drafts'}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
          Loading assessments...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <BookOpen className="mx-auto h-8 w-8 text-slate-400" />
          <h3 className="mt-3 text-sm font-semibold text-slate-900">No assessments found</h3>
          <p className="mt-1 text-sm text-slate-500">
            Create your first assessment to start adding MCQ questions.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const isReleased = item.status === 'RELEASED';
            return (
              <div
                key={item._id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs transition-shadow hover:shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <Link
                      to={`/assessments/${item._id}`}
                      className="text-base font-semibold text-slate-900 hover:underline"
                    >
                      {item.title}
                    </Link>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        isReleased
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border border-amber-200'
                      }`}
                    >
                      {isReleased ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> RELEASED
                        </>
                      ) : (
                        'DRAFT'
                      )}
                    </span>
                  </div>

                  <p className="mt-2 line-clamp-2 text-sm text-slate-600">{item.description}</p>

                  <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700 sm:grid-cols-4">
                    <div>
                      <span className="block text-slate-400">Duration</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 font-medium">
                        <Clock className="h-3 w-3" /> {item.durationMinutes}m
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Questions</span>
                      <span className="mt-0.5 block font-medium">
                        {item.questionCount ?? 0} ({item.totalMarks ?? 0} pts)
                      </span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Pass Threshold</span>
                      <span className="mt-0.5 block font-medium">{item.passingScore}%</span>
                    </div>
                    <div>
                      <span className="block text-slate-400">Attempts</span>
                      <span className="mt-0.5 inline-flex items-center gap-1 font-medium">
                        <Users className="h-3 w-3" /> {item.attemptCount ?? 0}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/assessments/${item._id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <FileEdit className="h-3.5 w-3.5" />
                      Builder & MCQs
                    </Link>
                    <button
                      onClick={() => handleDelete(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                      title="Delete assessment"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <button
                    onClick={() => handleToggleRelease(item)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      isReleased
                        ? 'border border-slate-300 bg-slate-100 text-slate-700 hover:bg-slate-200'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    {isReleased ? (
                      <>
                        <Archive className="h-3.5 w-3.5" /> Unpublish to Draft
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" /> Release Assessment
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Assessment Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">Create New Assessment</h2>
              <button
                onClick={() => setShowCreateModal(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Title</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Data Structures & Algorithms Mid-Term"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">Description</label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions and syllabus coverage for candidates..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={480}
                    required
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Passing Score (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={passingScore}
                    onChange={(e) => setPassingScore(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <div>
                    <span className="block text-sm font-medium text-slate-900">Negative Marking</span>
                    <span className="block text-xs text-slate-500">
                      Deduct a fraction of marks for incorrect responses
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={negativeMarkingEnabled}
                    onChange={(e) => setNegativeMarkingEnabled(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-slate-900"
                  />
                </label>

                {negativeMarkingEnabled && (
                  <div className="mt-3 pt-3 border-t border-slate-200">
                    <label className="mb-1 block text-xs font-medium text-slate-700">
                      Penalty Ratio per Wrong Answer (e.g., 0.25 = 1/4th mark)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      max={1}
                      value={negativeMarkRatio}
                      onChange={(e) => setNegativeMarkRatio(Number(e.target.value))}
                      className="w-32 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {creating ? 'Creating...' : 'Create Draft'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
