import { Attempt } from '../models/Attempt.js';
import { ProctorLog } from '../models/ProctorLog.js';
import { finalizeAttempt } from './attemptController.js';

const MAX_STRIKES = 3;

const LOCKDOWN_STRIKE_EVENTS = new Set([
  'FULLSCREEN_EXIT',
  'TAB_SWITCH',
  'WINDOW_BLUR',
  'CONTEXT_MENU_ATTEMPT',
  'SHORTCUT_BLOCKED',
]);

export async function logProctorEvent(req, res, next) {
  try {
    const { attemptId, category, eventType, severity, details, clientTimestamp, countAsStrike } = req.body;

    if (!attemptId || !category || !eventType) {
      return res.status(400).json({ message: 'attemptId, category, and eventType are required.' });
    }

    const attempt = await Attempt.findOne({
      _id: attemptId,
      studentId: req.user._id,
    });

    if (!attempt) {
      return res.status(404).json({ message: 'Attempt not found.' });
    }

    if (attempt.status !== 'IN_PROGRESS') {
      return res.status(409).json({
        message: 'Attempt is already locked.',
        locked: true,
        autoSubmitted: attempt.autoSubmitted,
      });
    }

    const isStrike =
      Boolean(countAsStrike) ||
      (category === 'LOCKDOWN' && LOCKDOWN_STRIKE_EVENTS.has(eventType));

    let strikeNumber = null;
    if (isStrike) {
      attempt.violationCount += 1;
      strikeNumber = attempt.violationCount;
    }

    if (category === 'AI_PROCTOR') {
      attempt.aiAnomalyCount += 1;
    }

    const log = await ProctorLog.create({
      attemptId: attempt._id,
      assessmentId: attempt.assessmentId,
      studentId: attempt.studentId,
      category,
      eventType,
      severity: isStrike ? (attempt.violationCount >= MAX_STRIKES ? 'CRITICAL' : 'STRIKE') : severity || 'WARNING',
      details: details || '',
      strikeNumber,
      clientTimestamp: clientTimestamp ? new Date(clientTimestamp) : new Date(),
    });

    if (attempt.violationCount >= MAX_STRIKES) {
      await attempt.save();
      const finalized = await finalizeAttempt(attempt, 'MAX_VIOLATIONS_EXCEEDED');
      return res.status(200).json({
        log,
        violationCount: finalized.violationCount,
        aiAnomalyCount: finalized.aiAnomalyCount,
        maxStrikes: MAX_STRIKES,
        autoSubmitted: true,
        attempt: finalized,
      });
    }

    await attempt.save();

    return res.status(201).json({
      log,
      violationCount: attempt.violationCount,
      aiAnomalyCount: attempt.aiAnomalyCount,
      maxStrikes: MAX_STRIKES,
      autoSubmitted: false,
    });
  } catch (err) {
    next(err);
  }
}

export async function getRecentProctorLogsForAdmin(req, res, next) {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const logs = await ProctorLog.find()
      .populate('studentId', 'fullName email mobile')
      .populate('assessmentId', 'title')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return res.json({ logs });
  } catch (err) {
    next(err);
  }
}
