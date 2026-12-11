import { Assessment } from '../models/Assessment.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';

/**
 * Parses CSV text for bulk MCQ upload.
 * Expected columns: questionText,imageUrl,option1,option2,option3,option4,correctOptionIndex,marks
 */
function parseCsvQuestions(csvText) {
  const lines = csvText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error('CSV must include a header row and at least one question row.');
  }

  const parseCsvRow = (row) => {
    const values = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < row.length; i += 1) {
      const ch = row[i];
      if (ch === '"') {
        if (inQuotes && row[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        values.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    values.push(current.trim());
    return values;
  };

  const headers = parseCsvRow(lines[0]).map((h) => h.toLowerCase());
  const results = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = parseCsvRow(lines[i]);
    const get = (name, fallbackIndex) => {
      const idx = headers.indexOf(name.toLowerCase());
      return idx >= 0 ? cols[idx] : cols[fallbackIndex];
    };

    const questionText = get('questiontext', 0) || '';
    const imageUrl = get('imageurl', 1) || '';
    const options = [
      get('option1', 2) || '',
      get('option2', 3) || '',
      get('option3', 4) || '',
      get('option4', 5) || '',
    ];
    const correctOptionIndex = Number(get('correctoptionindex', 6));
    const marks = Number(get('marks', 7) || 1);

    results.push({
      questionText,
      imageUrl,
      options,
      correctOptionIndex,
      marks,
    });
  }

  return results;
}

export async function createAssessment(req, res, next) {
  try {
    const {
      title,
      description,
      durationMinutes,
      passingScore,
      negativeMarkingEnabled,
      negativeMarkRatio,
    } = req.body;

    const assessment = await Assessment.create({
      title,
      description,
      durationMinutes: Number(durationMinutes),
      passingScore: Number(passingScore ?? 40),
      negativeMarkingEnabled: Boolean(negativeMarkingEnabled),
      negativeMarkRatio: Number(negativeMarkRatio ?? 0.25),
      status: 'DRAFT',
      createdBy: req.user._id,
    });

    return res.status(201).json({ assessment });
  } catch (err) {
    next(err);
  }
}

export async function listAdminAssessments(req, res, next) {
  try {
    const assessments = await Assessment.find().sort({ createdAt: -1 }).lean();
    const counts = await Question.aggregate([
      { $group: { _id: '$assessmentId', questionCount: { $sum: 1 }, totalMarks: { $sum: '$marks' } } },
    ]);
    const attemptCounts = await Attempt.aggregate([
      { $group: { _id: '$assessmentId', attemptCount: { $sum: 1 } } },
    ]);

    const questionMap = new Map(counts.map((c) => [String(c._id), c]));
    const attemptMap = new Map(attemptCounts.map((a) => [String(a._id), a.attemptCount]));

    const enriched = assessments.map((item) => {
      const qStats = questionMap.get(String(item._id));
      return {
        ...item,
        questionCount: qStats?.questionCount || 0,
        totalMarks: qStats?.totalMarks || 0,
        attemptCount: attemptMap.get(String(item._id)) || 0,
      };
    });

    return res.json({ assessments: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getAdminAssessmentById(req, res, next) {
  try {
    const assessment = await Assessment.findById(req.params.id).lean();
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    const questions = await Question.find({ assessmentId: assessment._id })
      .sort({ order: 1, createdAt: 1 })
      .lean();

    return res.json({ assessment, questions });
  } catch (err) {
    next(err);
  }
}

export async function updateAssessment(req, res, next) {
  try {
    const allowedFields = [
      'title',
      'description',
      'durationMinutes',
      'passingScore',
      'negativeMarkingEnabled',
      'negativeMarkRatio',
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }

    const assessment = await Assessment.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    );

    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    return res.json({ assessment });
  } catch (err) {
    next(err);
  }
}

export async function toggleAssessmentRelease(req, res, next) {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    const requestedStatus = req.body?.status;
    const nextStatus =
      requestedStatus === 'DRAFT' || requestedStatus === 'RELEASED'
        ? requestedStatus
        : assessment.status === 'RELEASED'
          ? 'DRAFT'
          : 'RELEASED';

    if (nextStatus === 'RELEASED') {
      const qCount = await Question.countDocuments({ assessmentId: assessment._id });
      if (qCount === 0) {
        return res.status(400).json({
          message: 'Add at least 1 question before releasing this assessment to students.',
        });
      }
      assessment.releasedAt = new Date();
    }

    assessment.status = nextStatus;
    await assessment.save();

    return res.json({
      message:
        nextStatus === 'RELEASED'
          ? 'Assessment released and is now live for students.'
          : 'Assessment reverted to DRAFT status.',
      assessment,
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteAssessment(req, res, next) {
  try {
    const assessment = await Assessment.findByIdAndDelete(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }
    await Question.deleteMany({ assessmentId: assessment._id });
    return res.json({ message: 'Assessment and its questions deleted.' });
  } catch (err) {
    next(err);
  }
}

export async function addQuestion(req, res, next) {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    const existingCount = await Question.countDocuments({ assessmentId: assessment._id });
    const { questionText, imageUrl, options, correctOptionIndex, marks } = req.body;

    const question = await Question.create({
      assessmentId: assessment._id,
      questionText,
      imageUrl: imageUrl || '',
      options,
      correctOptionIndex: Number(correctOptionIndex),
      marks: Number(marks || 1),
      order: existingCount,
    });

    return res.status(201).json({ question });
  } catch (err) {
    next(err);
  }
}

export async function updateQuestion(req, res, next) {
  try {
    const { questionText, imageUrl, options, correctOptionIndex, marks } = req.body;
    const question = await Question.findOneAndUpdate(
      { _id: req.params.questionId, assessmentId: req.params.id },
      {
        ...(questionText !== undefined ? { questionText } : {}),
        ...(imageUrl !== undefined ? { imageUrl } : {}),
        ...(options !== undefined ? { options } : {}),
        ...(correctOptionIndex !== undefined ? { correctOptionIndex: Number(correctOptionIndex) } : {}),
        ...(marks !== undefined ? { marks: Number(marks) } : {}),
      },
      { new: true, runValidators: true }
    );

    if (!question) {
      return res.status(404).json({ message: 'Question not found.' });
    }

    return res.json({ question });
  } catch (err) {
    next(err);
  }
}

export async function deleteQuestion(req, res, next) {
  try {
    const question = await Question.findOneAndDelete({
      _id: req.params.questionId,
      assessmentId: req.params.id,
    });
    if (!question) {
      return res.status(404).json({ message: 'Question not found.' });
    }
    return res.json({ message: 'Question removed.' });
  } catch (err) {
    next(err);
  }
}

export async function bulkUploadQuestions(req, res, next) {
  try {
    const assessment = await Assessment.findById(req.params.id);
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    let items = [];
    if (Array.isArray(req.body?.questions)) {
      items = req.body.questions;
    } else if (typeof req.body?.csv === 'string') {
      items = parseCsvQuestions(req.body.csv);
    } else {
      return res.status(400).json({
        message: 'Provide either a JSON `questions` array or `csv` string.',
      });
    }

    if (items.length === 0) {
      return res.status(400).json({ message: 'No questions found in upload payload.' });
    }

    const baseOrder = await Question.countDocuments({ assessmentId: assessment._id });
    const docs = [];

    for (let idx = 0; idx < items.length; idx += 1) {
      const item = items[idx];
      if (
        !item.questionText ||
        !Array.isArray(item.options) ||
        item.options.length !== 4 ||
        item.options.some((o) => !String(o).trim()) ||
        Number.isNaN(Number(item.correctOptionIndex)) ||
        Number(item.correctOptionIndex) < 0 ||
        Number(item.correctOptionIndex) > 3
      ) {
        return res.status(400).json({
          message: `Invalid question entry at row ${idx + 1}. Ensure questionText, 4 non-empty options, and correctOptionIndex (0-3) are provided.`,
        });
      }

      docs.push({
        assessmentId: assessment._id,
        questionText: String(item.questionText).trim(),
        imageUrl: String(item.imageUrl || '').trim(),
        options: item.options.map((o) => String(o).trim()),
        correctOptionIndex: Number(item.correctOptionIndex),
        marks: Number(item.marks) > 0 ? Number(item.marks) : 1,
        order: baseOrder + idx,
      });
    }

    const created = await Question.insertMany(docs);
    return res.status(201).json({
      message: `${created.length} questions imported successfully.`,
      count: created.length,
      questions: created,
    });
  } catch (err) {
    next(err);
  }
}

export async function listReleasedAssessmentsForStudent(req, res, next) {
  try {
    const assessments = await Assessment.find({ status: 'RELEASED' })
      .sort({ releasedAt: -1, createdAt: -1 })
      .lean();

    const assessmentIds = assessments.map((a) => a._id);
    const [questionCounts, studentAttempts] = await Promise.all([
      Question.aggregate([
        { $match: { assessmentId: { $in: assessmentIds } } },
        { $group: { _id: '$assessmentId', questionCount: { $sum: 1 }, totalMarks: { $sum: '$marks' } } },
      ]),
      Attempt.find({
        studentId: req.user._id,
        assessmentId: { $in: assessmentIds },
      }).lean(),
    ]);

    const qMap = new Map(questionCounts.map((q) => [String(q._id), q]));
    const aMap = new Map(studentAttempts.map((a) => [String(a.assessmentId), a]));

    const payload = assessments.map((item) => {
      const q = qMap.get(String(item._id));
      const attempt = aMap.get(String(item._id));
      return {
        _id: item._id,
        title: item.title,
        description: item.description,
        durationMinutes: item.durationMinutes,
        passingScore: item.passingScore,
        negativeMarkingEnabled: item.negativeMarkingEnabled,
        negativeMarkRatio: item.negativeMarkRatio,
        releasedAt: item.releasedAt,
        questionCount: q?.questionCount || 0,
        totalMarks: q?.totalMarks || 0,
        attempt: attempt
          ? {
              _id: attempt._id,
              status: attempt.status,
              score: attempt.score,
              maxScore: attempt.maxScore,
              percentage: attempt.percentage,
              passed: attempt.passed,
              autoSubmitted: attempt.autoSubmitted,
              violationCount: attempt.violationCount,
              submittedAt: attempt.submittedAt,
            }
          : null,
      };
    });

    return res.json({ assessments: payload });
  } catch (err) {
    next(err);
  }
}
