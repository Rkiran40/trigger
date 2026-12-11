import { Router } from 'express';
import {
  createAssessment,
  listAdminAssessments,
  getAdminAssessmentById,
  updateAssessment,
  toggleAssessmentRelease,
  deleteAssessment,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  bulkUploadQuestions,
  listReleasedAssessmentsForStudent,
} from '../controllers/assessmentController.js';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/auth.js';

const router = Router();

// Student route: ONLY RELEASED assessments
router.get('/released', requireAuth, requireStudent, listReleasedAssessmentsForStudent);

// Admin routes
router.get('/', requireAuth, requireAdmin, listAdminAssessments);
router.post('/', requireAuth, requireAdmin, createAssessment);
router.get('/:id', requireAuth, requireAdmin, getAdminAssessmentById);
router.patch('/:id', requireAuth, requireAdmin, updateAssessment);
router.patch('/:id/release', requireAuth, requireAdmin, toggleAssessmentRelease);
router.delete('/:id', requireAuth, requireAdmin, deleteAssessment);

// Dynamic Question Management + Bulk Upload
router.post('/:id/questions', requireAuth, requireAdmin, addQuestion);
router.post('/:id/questions/bulk', requireAuth, requireAdmin, bulkUploadQuestions);
router.patch('/:id/questions/:questionId', requireAuth, requireAdmin, updateQuestion);
router.delete('/:id/questions/:questionId', requireAuth, requireAdmin, deleteQuestion);

export default router;
