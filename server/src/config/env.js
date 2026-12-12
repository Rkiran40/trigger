import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/exam_platform',
  jwtSecret: process.env.JWT_SECRET || 'dev_fallback_jwt_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '12h',
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:3000').replace(/\/+$/, ''),
  adminOrigin: (process.env.ADMIN_ORIGIN || 'http://localhost:5173').replace(/\/+$/, ''),
  gmailUser: process.env.GMAIL_USER || '',
  gmailAppPassword: process.env.GMAIL_APP_PASSWORD || '',
  brevoApiKey: process.env.BREVO_API_KEY || '',
  brevoSenderEmail: process.env.BREVO_SENDER_EMAIL || '',
  emailFromName: process.env.EMAIL_FROM_NAME || 'Veritas Assessment Portal',
};
