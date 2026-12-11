export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  role: 'admin' | 'student';
}

export type AssessmentStatus = 'DRAFT' | 'RELEASED';

export interface Assessment {
  _id: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScore: number;
  negativeMarkingEnabled: boolean;
  negativeMarkRatio: number;
  status: AssessmentStatus;
  releasedAt: string | null;
  createdAt: string;
  updatedAt: string;
  questionCount?: number;
  totalMarks?: number;
  attemptCount?: number;
}

export interface Question {
  _id: string;
  assessmentId: string;
  questionText: string;
  imageUrl?: string;
  options: [string, string, string, string];
  correctOptionIndex: number;
  marks: number;
  order: number;
}

export interface ProctorSummary {
  totalLogs: number;
  tabSwitches: number;
  fullscreenExits: number;
  faceMissing: number;
  multipleFaces: number;
  lookingAway: number;
}

export interface AttemptRecord {
  _id: string;
  assessmentId: {
    _id: string;
    title: string;
    durationMinutes: number;
    passingScore: number;
    negativeMarkingEnabled?: boolean;
  };
  studentId: {
    _id: string;
    fullName: string;
    email: string;
    mobile: string;
  };
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  violationCount: number;
  aiAnomalyCount: number;
  autoSubmitted: boolean;
  submissionReason: string | null;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  correctCount: number;
  incorrectCount: number;
  unansweredCount: number;
  proctorSummary?: ProctorSummary;
}

export interface ProctorLogEntry {
  _id: string;
  attemptId: string;
  category: 'LOCKDOWN' | 'AI_PROCTOR';
  eventType: string;
  severity: 'WARNING' | 'STRIKE' | 'CRITICAL';
  details: string;
  strikeNumber: number | null;
  clientTimestamp: string;
  createdAt: string;
  studentId?: { fullName: string; email: string };
  assessmentId?: { title: string };
}
