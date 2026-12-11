import { Router } from 'express';
import {
  logProctorEvent,
  getRecentProctorLogsForAdmin,
} from '../controllers/proctorController.js';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/auth.js';

const router = Router();

router.post('/log', requireAuth, requireStudent, logProctorEvent);
router.get('/recent', requireAuth, requireAdmin, getRecentProctorLogsForAdmin);

export default router;
