import { Router } from 'express';
import {
  signup,
  verifyOtp,
  resendOtp,
  login,
  adminLogin,
  getMe,
} from '../controllers/authController.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

router.post('/signup', signup);
router.post('/verify-otp', verifyOtp);
router.post('/resend-otp', resendOtp);
router.post('/login', login);
router.post('/admin/login', adminLogin);
router.get('/me', requireAuth, getMe);

export default router;
