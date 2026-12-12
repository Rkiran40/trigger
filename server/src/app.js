import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import authRoutes from './routes/authRoutes.js';
import assessmentRoutes from './routes/assessmentRoutes.js';
import attemptRoutes from './routes/attemptRoutes.js';
import proctorRoutes from './routes/proctorRoutes.js';
import { notFoundHandler, errorHandler } from './middleware/errorHandler.js';

const app = express();
app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin: [env.clientOrigin, env.adminOrigin],
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication requests. Please try again later.' },
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'exam-platform-server',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/assessments', assessmentRoutes);
app.use('/api/attempts', attemptRoutes);
app.use('/api/proctoring', proctorRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
