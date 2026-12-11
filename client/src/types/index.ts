export interface StudentUser {
  id: string;
  fullName: string;
  mobile: string;
  email: string;
  role: 'student' | 'admin';
  isEmailVerified: boolean;
}

export interface ReleasedAssessment {
  _id: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingScore: number;
  negativeMarkingEnabled: boolean;
  negativeMarkRatio: number;
  releasedAt: string | null;
  questionCount: number;
  totalMarks: number;
  attempt: {
    _id: string;
    status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
    score: number;
    maxScore: number;
    percentage: number;
    passed: boolean;
    autoSubmitted: boolean;
    violationCount: number;
    submittedAt: string | null;
  } | null;
}

export interface ExamQuestion {
  _id: string;
  questionText: string;
  imageUrl?: string;
  options: [string, string, string, string];
  marks: number;
  order: number;
}

export interface AnswerEntry {
  questionId: string;
  selectedOptionIndex: number | null;
  markedForReview: boolean;
}

export interface ExamAttempt {
  _id: string;
  assessmentId: string;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  expiresAt: string;
  submittedAt: string | null;
  answers: AnswerEntry[];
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
}
