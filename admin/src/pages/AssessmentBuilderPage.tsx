import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Save,
  Send,
  Archive,
  Plus,
  Trash2,
  Edit3,
  Upload,
  CheckCircle2,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import { Assessment, Question } from '../types';
import { apiRequest } from '../lib/api';

interface QuestionDraft {
  questionText: string;
  imageUrl: string;
  options: [string, string, string, string];
  correctOptionIndex: number;
  marks: number;
}

const emptyQuestionDraft: QuestionDraft = {
  questionText: '',
  imageUrl: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  marks: 1,
};

const SAMPLE_JSON = JSON.stringify(
  [
    {
      questionText: 'Which protocol is stateless by design at the application layer?',
      imageUrl: '',
      options: ['FTP', 'HTTP', 'SSH', 'SMTP'],
      correctOptionIndex: 1,
      marks: 2,
    },
  ],
  null,
  2
);

const SAMPLE_CSV = `questionText,imageUrl,option1,option2,option3,option4,correctOptionIndex,marks
"What is the worst-case time complexity of Binary Search?","","O(1)","O(log n)","O(n)","O(n log n)",1,2`;

export function AssessmentBuilderPage() {
  const { id } = useParams<{ id: string }>();
  const [assessment, setAssessment] = useState<Assessment | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  // Question modal state
  const [qModalOpen, setQModalOpen] = useState(false);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [qDraft, setQDraft] = useState<QuestionDraft>(emptyQuestionDraft);
  const [savingQuestion, setSavingQuestion] = useState(false);

  // Bulk upload modal state
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkMode, setBulkMode] = useState<'JSON' | 'CSV'>('JSON');
  const [bulkContent, setBulkContent] = useState(SAMPLE_JSON);
  const [uploadingBulk, setUploadingBulk] = useState(false);

  const loadData = async () => {
    if (!id) return;
    try {
      setError('');
      const res = await apiRequest<{ assessment: Assessment; questions: Question[] }>(
        `/assessments/${id}`
      );
      setAssessment(res.assessment);
      setQuestions(res.questions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load assessment.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleSaveMeta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assessment) return;
    setSavingMeta(true);
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest<{ assessment: Assessment }>(`/assessments/${assessment._id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: assessment.title,
          description: assessment.description,
          durationMinutes: Number(assessment.durationMinutes),
          passingScore: Number(assessment.passingScore),
          negativeMarkingEnabled: assessment.negativeMarkingEnabled,
          negativeMarkRatio: Number(assessment.negativeMarkRatio),
        }),
      });
      setAssessment(res.assessment);
      setFeedback('Assessment settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save assessment settings.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleToggleRelease = async () => {
    if (!assessment) return;
    setError('');
    setFeedback('');
    try {
      const res = await apiRequest<{ assessment: Assessment; message: string }>(
        `/assessments/${assessment._id}/release`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            status: assessment.status === 'RELEASED' ? 'DRAFT' : 'RELEASED',
          }),
        }
      );
      setAssessment(res.assessment);
      setFeedback(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to change release status.');
    }
  };

  const openAddQuestion = () => {
    setEditingQuestionId(null);
    setQDraft({ ...emptyQuestionDraft, options: ['', '', '', ''] });
    setQModalOpen(true);
  };

  const openEditQuestion = (q: Question) => {
    setEditingQuestionId(q._id);
    setQDraft({
      questionText: q.questionText,
      imageUrl: q.imageUrl || '',
      options: [...q.options] as [string, string, string, string],
      correctOptionIndex: q.correctOptionIndex,
      marks: q.marks,
    });
    setQModalOpen(true);
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setSavingQuestion(true);
    setError('');
    try {
      if (editingQuestionId) {
        await apiRequest(`/assessments/${id}/questions/${editingQuestionId}`, {
          method: 'PATCH',
          body: JSON.stringify(qDraft),
        });
      } else {
        await apiRequest(`/assessments/${id}/questions`, {
          method: 'POST',
          body: JSON.stringify(qDraft),
        });
      }
      setQModalOpen(false);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save question.');
    } finally {
      setSavingQuestion(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!id || !window.confirm('Delete this question?')) return;
    try {
      await apiRequest(`/assessments/${id}/questions/${questionId}`, { method: 'DELETE' });
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete question.');
    }
  };

  const handleBulkUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!id) return;
    setUploadingBulk(true);
    setError('');
    setFeedback('');
    try {
      let bodyPayload: Record<string, unknown>;
      if (bulkMode === 'JSON') {
        const parsed = JSON.parse(bulkContent);
        bodyPayload = { questions: parsed };
      } else {
        bodyPayload = { csv: bulkContent };
      }

      const res = await apiRequest<{ message: string }>(`/assessments/${id}/questions/bulk`, {
        method: 'POST',
        body: JSON.stringify(bodyPayload),
      });
      setBulkOpen(false);
      setFeedback(res.message);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Bulk import failed.');
    } finally {
      setUploadingBulk(false);
    }
  };

  const handleFileImport = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setBulkContent(reader.result);
      }
    };
    reader.readAsText(file);
  };

  if (loading) {
    return <div className="p-8 text-sm text-slate-500">Loading assessment builder...</div>;
  }

  if (!assessment) {
    return <div className="p-8 text-sm text-red-600">{error || 'Assessment not found.'}</div>;
  }

  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);
  const isReleased = assessment.status === 'RELEASED';

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/assessments"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-xl font-semibold text-slate-900">{assessment.title}</h1>
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                  isReleased
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border border-amber-200'
                }`}
              >
                {assessment.status}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              {questions.length} Questions • {totalMarks} Total Marks
            </p>
          </div>
        </div>

        <button
          onClick={handleToggleRelease}
          className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            isReleased
              ? 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          {isReleased ? (
            <>
              <Archive className="h-4 w-4" /> Revert to Draft
            </>
          ) : (
            <>
              <Send className="h-4 w-4" /> Release Assessment
            </>
          )}
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Assessment Settings Form */}
        <form
          onSubmit={handleSaveMeta}
          className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4 h-fit"
        >
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
            Assessment Configuration
          </h2>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Title</label>
            <input
              type="text"
              required
              value={assessment.title}
              onChange={(e) => setAssessment({ ...assessment, title: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-600">Description</label>
            <textarea
              required
              rows={3}
              value={assessment.description}
              onChange={(e) => setAssessment({ ...assessment, description: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Duration (min)</label>
              <input
                type="number"
                min={1}
                max={480}
                required
                value={assessment.durationMinutes}
                onChange={(e) =>
                  setAssessment({ ...assessment, durationMinutes: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Passing (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                required
                value={assessment.passingScore}
                onChange={(e) =>
                  setAssessment({ ...assessment, passingScore: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-xs font-medium text-slate-800">Enable Negative Marking</span>
              <input
                type="checkbox"
                checked={assessment.negativeMarkingEnabled}
                onChange={(e) =>
                  setAssessment({ ...assessment, negativeMarkingEnabled: e.target.checked })
                }
                className="h-4 w-4 rounded"
              />
            </label>
            {assessment.negativeMarkingEnabled && (
              <div className="mt-2.5 pt-2.5 border-t border-slate-200">
                <label className="mb-1 block text-xs text-slate-600">
                  Penalty Ratio (0 to 1)
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  value={assessment.negativeMarkRatio}
                  onChange={(e) =>
                    setAssessment({ ...assessment, negativeMarkRatio: Number(e.target.value) })
                  }
                  className="w-28 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-sm"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={savingMeta}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {savingMeta ? 'Saving...' : 'Save Configuration'}
          </button>
        </form>

        {/* Questions List */}
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Question Bank</h2>
              <p className="text-xs text-slate-500">
                Add MCQs individually or import via JSON/CSV.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => {
                  setBulkMode('JSON');
                  setBulkContent(SAMPLE_JSON);
                  setBulkOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Upload className="h-3.5 w-3.5" />
                Bulk JSON/CSV
              </button>
              <button
                onClick={openAddQuestion}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </button>
            </div>
          </div>

          {questions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No questions added yet. Add at least 1 question before releasing this assessment.
            </div>
          ) : (
            <div className="space-y-3">
              {questions.map((q, index) => (
                <div
                  key={q._id}
                  className="rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                          Q{index + 1}
                        </span>
                        <span>{q.marks} {q.marks === 1 ? 'Mark' : 'Marks'}</span>
                      </div>
                      <p className="mt-2 text-sm font-medium text-slate-900">{q.questionText}</p>
                      {q.imageUrl && (
                        <div className="mt-2 inline-flex items-center gap-1.5 rounded bg-slate-100 px-2 py-1 text-xs text-slate-600">
                          <ImageIcon className="h-3.5 w-3.5" />
                          <span className="truncate max-w-xs">{q.imageUrl}</span>
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        onClick={() => openEditQuestion(q)}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        title="Edit question"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteQuestion(q._id)}
                        className="rounded-lg border border-slate-200 p-1.5 text-red-600 hover:bg-red-50"
                        title="Delete question"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, optIdx) => {
                      const isCorrect = optIdx === q.correctOptionIndex;
                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
                            isCorrect
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-medium'
                              : 'border-slate-200 bg-slate-50 text-slate-700'
                          }`}
                        >
                          <span className="font-mono font-semibold">
                            {String.fromCharCode(65 + optIdx)}.
                          </span>
                          <span className="flex-1">{opt}</span>
                          {isCorrect && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Add / Edit Question Modal */}
      {qModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingQuestionId ? 'Edit Question' : 'Add MCQ Question'}
              </h3>
              <button
                onClick={() => setQModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveQuestion} className="space-y-4 p-6">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-700">
                  Question Text
                </label>
                <textarea
                  required
                  rows={3}
                  value={qDraft.questionText}
                  onChange={(e) => setQDraft({ ...qDraft, questionText: e.target.value })}
                  placeholder="Enter the question stem..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-medium text-slate-700">
                    Optional Image URL
                  </label>
                  <input
                    type="url"
                    value={qDraft.imageUrl}
                    onChange={(e) => setQDraft({ ...qDraft, imageUrl: e.target.value })}
                    placeholder="https://example.com/diagram.png"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Marks</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={100}
                    required
                    value={qDraft.marks}
                    onChange={(e) => setQDraft({ ...qDraft, marks: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-700">
                  Options (Select the radio button for the correct answer)
                </label>
                {qDraft.options.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="correctOption"
                      checked={qDraft.correctOptionIndex === idx}
                      onChange={() => setQDraft({ ...qDraft, correctOptionIndex: idx })}
                      className="h-4 w-4 text-emerald-600"
                    />
                    <span className="w-5 text-xs font-mono font-semibold text-slate-500">
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <input
                      type="text"
                      required
                      value={opt}
                      onChange={(e) => {
                        const nextOpts = [...qDraft.options] as [string, string, string, string];
                        nextOpts[idx] = e.target.value;
                        setQDraft({ ...qDraft, options: nextOpts });
                      }}
                      placeholder={`Option ${String.fromCharCode(65 + idx)}`}
                      className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setQModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingQuestion}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {savingQuestion ? 'Saving...' : editingQuestionId ? 'Update Question' : 'Add Question'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk JSON/CSV Upload Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl my-8">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <h3 className="text-base font-semibold text-slate-900">Bulk Question Import</h3>
              <button
                onClick={() => setBulkOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleBulkUpload} className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                  {(['JSON', 'CSV'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => {
                        setBulkMode(mode);
                        setBulkContent(mode === 'JSON' ? SAMPLE_JSON : SAMPLE_CSV);
                      }}
                      className={`rounded-md px-3 py-1 text-xs font-medium ${
                        bulkMode === mode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {mode} Format
                    </button>
                  ))}
                </div>

                <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50">
                  Load .{bulkMode.toLowerCase()} File
                  <input
                    type="file"
                    accept={bulkMode === 'JSON' ? '.json' : '.csv'}
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) handleFileImport(file);
                    }}
                  />
                </label>
              </div>

              <textarea
                rows={10}
                required
                value={bulkContent}
                onChange={(e) => setBulkContent(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
              />

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploadingBulk}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {uploadingBulk ? 'Importing...' : 'Import Questions'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
