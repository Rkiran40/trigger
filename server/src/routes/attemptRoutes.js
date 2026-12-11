import { Router } from 'express';
import {
  startAttempt,
  saveAnswer,
  submitAttempt,
  getMyAttemptById,
  listMyAttempts,
  listAllAttemptsForAdmin,
  getAttemptDetailsForAdmin,
} from '../controllers/attemptController.js';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/auth.js';

const router = Router();

// Student routes
router.post('/start', requireAuth, requireStudent, startAttempt);
router.get('/my', requireAuth, requireStudent, listMyAttempts);
router.get('/my/:id', requireAuth, requireStudent, getMyAttemptById);
router.patch('/:id/answer', requireAuth, requireStudent, saveAnswer);
router.post('/:id/submit', requireAuth, requireStudent, submitAttempt);

// Admin routes
router.get('/', requireAuth, requireAdmin, listAllAttemptsForAdmin);
router.get('/:id', requireAuth, requireAdmin, getAttemptDetailsForAdmin);

export default router;
