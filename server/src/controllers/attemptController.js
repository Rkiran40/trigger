import { Assessment } from '../models/Assessment.js';
import { Question } from '../models/Question.js';
import { Attempt } from '../models/Attempt.js';
import { ProctorLog } from '../models/ProctorLog.js';
import { evaluateAttemptScore } from '../services/scoringService.js';

export async function finalizeAttempt(attempt, reason = 'MANUAL_SUBMIT') {
  if (attempt.status !== 'IN_PROGRESS') {
    return attempt;
  }

  const [assessment, questions] = await Promise.all([
    Assessment.findById(attempt.assessmentId).lean(),
    Question.find({ assessmentId: attempt.assessmentId }).lean(),
  ]);

  const result = evaluateAttemptScore({
    assessment,
    questions,
    answers: attempt.answers,
  });

  attempt.status = reason === 'MANUAL_SUBMIT' ? 'SUBMITTED' : 'AUTO_SUBMITTED';
  attempt.autoSubmitted = reason !== 'MANUAL_SUBMIT';
  attempt.submissionReason = reason;
  attempt.submittedAt = new Date();
  attempt.score = result.score;
  attempt.maxScore = result.maxScore;
  attempt.percentage = result.percentage;
  attempt.passed = result.passed;
  attempt.correctCount = result.correctCount;
  attempt.incorrectCount = result.incorrectCount;
  attempt.unansweredCount = result.unansweredCount;

  await attempt.save();
  return attempt;
}

export async function startAttempt(req, res, next) {
  try {
    const { assessmentId } = req.body;
    if (!assessmentId) {
      return res.status(400).json({ message: 'assessmentId is required.' });
    }

    const assessment = await Assessment.findById(assessmentId).lean();
    if (!assessment) {
      return res.status(404).json({ message: 'Assessment not found.' });
    }

    if (assessment.status !== 'RELEASED') {
      return res.status(403).json({ message: 'This assessment has not been released for students.' });
    }

    const questions = await Question.find({ assessmentId: assessment._id })
      .sort({ order: 1, createdAt: 1 })
      .select('-correctOptionIndex')
      .lean();

    if (questions.length === 0) {
      return res.status(400).json({ message: 'This assessment contains no questions.' });
    }

    let attempt = await Attempt.findOne({
      assessmentId: assessment._id,
      studentId: req.user._id,
    });

    if (attempt) {
      if (attempt.status !== 'IN_PROGRESS') {
        return res.status(409).json({
          message: 'This assessment session is locked because it has already been submitted.',
          locked: true,
          attemptId: attempt._id,
        });
      }

      if (Date.now() >= attempt.expiresAt.getTime()) {
        await finalizeAttempt(attempt, 'TIME_EXPIRED');
        return res.status(409).json({
          message: 'Your exam duration expired and the session has been auto-submitted.',
          locked: true,
          attemptId: attempt._id,
        });
      }

      return res.json({
        assessment,
        questions,
        attempt,
        resumed: true,
      });
    }

    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + assessment.durationMinutes * 60 * 1000);

    attempt = await Attempt.create({
      assessmentId: assessment._id,
      studentId: req.user._id,
      status: 'IN_PROGRESS',
      startedAt,
      expiresAt,
      answers: [],
    });

    return res.status(201).json({
      assessment,
      questions,
      attempt,
      resumed: false,
    });
  } catch (err) {
    next(err);
  }
}

export async function saveAnswer(req, res, next) {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found.' });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(409).json({
        message: 'Exam session is already submitted and locked.',
        locked: true,
      });
    }

    if (Date.now() >= attempt.expiresAt.getTime()) {
      await finalizeAttempt(attempt, 'TIME_EXPIRED');
      return res.status(409).json({
        message: 'Exam timer expired. Your attempt has been auto-submitted.',
        locked: true,
        attempt,
      });
    }

    const { questionId, selectedOptionIndex, markedForReview } = req.body;
    if (!questionId) {
      return res.status(400).json({ message: 'questionId is required.' });
    }

    const existingIndex = attempt.answers.findIndex(
      (a) => String(a.questionId) === String(questionId)
    );

    const parsedOption =
      selectedOptionIndex === null || selectedOptionIndex === undefined
        ? null
        : Number(selectedOptionIndex);

    if (parsedOption !== null && (Number.isNaN(parsedOption) || parsedOption < 0 || parsedOption > 3)) {
      return res.status(400).json({ message: 'selectedOptionIndex must be between 0 and 3 or null.' });
    }

    if (existingIndex >= 0) {
      if (selectedOptionIndex !== undefined) {
        attempt.answers[existingIndex].selectedOptionIndex = parsedOption;
      }
      if (markedForReview !== undefined) {
        attempt.answers[existingIndex].markedForReview = Boolean(markedForReview);
      }
      attempt.answers[existingIndex].updatedAt = new Date();
    } else {
      attempt.answers.push({
        questionId,
        selectedOptionIndex: parsedOption,
        markedForReview: Boolean(markedForReview),
        updatedAt: new Date(),
      });
    }

    await attempt.save();
    return res.json({ message: 'Answer saved.', answers: attempt.answers });
  } catch (err) {
    next(err);
  }
}

export async function submitAttempt(req, res, next) {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found.' });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return res.json({ attempt });
    }

    // Sync any final answers payload passed on submit
    if (Array.isArray(req.body?.answers)) {
      for (const item of req.body.answers) {
        if (!item?.questionId) continue;
        const idx = attempt.answers.findIndex(
          (a) => String(a.questionId) === String(item.questionId)
        );
        const val =
          item.selectedOptionIndex === null || item.selectedOptionIndex === undefined
            ? null
            : Number(item.selectedOptionIndex);
        if (idx >= 0) {
          attempt.answers[idx].selectedOptionIndex = val;
        } else {
          attempt.answers.push({
            questionId: item.questionId,
            selectedOptionIndex: val,
            markedForReview: Boolean(item.markedForReview),
          });
        }
      }
    }

    const allowedReasons = ['MANUAL_SUBMIT', 'TIME_EXPIRED', 'MAX_VIOLATIONS_EXCEEDED'];
    const reason = allowedReasons.includes(req.body?.reason)
      ? req.body.reason
      : Date.now() >= attempt.expiresAt.getTime()
        ? 'TIME_EXPIRED'
        : 'MANUAL_SUBMIT';

    const finalized = await finalizeAttempt(attempt, reason);
    return res.json({
      message: finalized.autoSubmitted
        ? 'Assessment auto-submitted and locked.'
        : 'Assessment submitted successfully.',
      attempt: finalized,
    });
  } catch (err) {
    next(err);
  }
}

export async function getMyAttemptById(req, res, next) {
  try {
    const attempt = await Attempt.findOne({
      _id: req.params.id,
      studentId: req.user._id,
    })
      .populate('assessmentId', 'title description durationMinutes passingScore negativeMarkingEnabled negativeMarkRatio')
      .lean();

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found.' });
    }

    const logs = await ProctorLog.find({ attemptId: attempt._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ attempt, logs });
  } catch (err) {
    next(err);
  }
}

export async function listMyAttempts(req, res, next) {
  try {
    const attempts = await Attempt.find({ studentId: req.user._id })
      .populate('assessmentId', 'title durationMinutes passingScore')
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ attempts });
  } catch (err) {
    next(err);
  }
}

export async function listAllAttemptsForAdmin(req, res, next) {
  try {
    const filter = {};
    if (req.query.assessmentId) {
      filter.assessmentId = req.query.assessmentId;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }

    const attempts = await Attempt.find(filter)
      .populate('studentId', 'fullName email mobile')
      .populate('assessmentId', 'title durationMinutes passingScore negativeMarkingEnabled')
      .sort({ updatedAt: -1 })
      .lean();

    const attemptIds = attempts.map((a) => a._id);
    const logStats = await ProctorLog.aggregate([
      { $match: { attemptId: { $in: attemptIds } } },
      {
        $group: {
          _id: '$attemptId',
          totalLogs: { $sum: 1 },
          tabSwitches: {
            $sum: {
              $cond: [{ $in: ['$eventType', ['TAB_SWITCH', 'WINDOW_BLUR']] }, 1, 0],
            },
          },
          fullscreenExits: {
            $sum: { $cond: [{ $eq: ['$eventType', 'FULLSCREEN_EXIT'] }, 1, 0] },
          },
          faceMissing: {
            $sum: { $cond: [{ $eq: ['$eventType', 'NO_FACE_DETECTED'] }, 1, 0] },
          },
          multipleFaces: {
            $sum: { $cond: [{ $eq: ['$eventType', 'MULTIPLE_FACES_DETECTED'] }, 1, 0] },
          },
          lookingAway: {
            $sum: { $cond: [{ $eq: ['$eventType', 'LOOKING_AWAY'] }, 1, 0] },
          },
        },
      },
    ]);

    const logMap = new Map(logStats.map((s) => [String(s._id), s]));

    const enriched = attempts.map((a) => ({
      ...a,
      proctorSummary: logMap.get(String(a._id)) || {
        totalLogs: 0,
        tabSwitches: 0,
        fullscreenExits: 0,
        faceMissing: 0,
        multipleFaces: 0,
        lookingAway: 0,
      },
    }));

    return res.json({ attempts: enriched });
  } catch (err) {
    next(err);
  }
}

export async function getAttemptDetailsForAdmin(req, res, next) {
  try {
    const attempt = await Attempt.findById(req.params.id)
      .populate('studentId', 'fullName email mobile')
      .populate('assessmentId', 'title durationMinutes passingScore negativeMarkingEnabled negativeMarkRatio')
      .lean();

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found.' });
    }

    const logs = await ProctorLog.find({ attemptId: attempt._id })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({ attempt, logs });
  } catch (err) {
    next(err);
  }
}
