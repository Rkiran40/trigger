import mongoose from 'mongoose';

const proctorLogSchema = new mongoose.Schema(
  {
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Attempt',
      required: true,
      index: true,
    },
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    category: {
      type: String,
      enum: ['LOCKDOWN', 'AI_PROCTOR'],
      required: true,
    },
    eventType: {
      type: String,
      enum: [
        'FULLSCREEN_EXIT',
        'TAB_SWITCH',
        'WINDOW_BLUR',
        'CONTEXT_MENU_ATTEMPT',
        'SHORTCUT_BLOCKED',
        'NO_FACE_DETECTED',
        'MULTIPLE_FACES_DETECTED',
        'LOOKING_AWAY',
        'CAMERA_INTERRUPTED',
      ],
      required: true,
    },
    severity: {
      type: String,
      enum: ['WARNING', 'STRIKE', 'CRITICAL'],
      default: 'WARNING',
    },
    details: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    strikeNumber: {
      type: Number,
      default: null,
    },
    clientTimestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

export const ProctorLog = mongoose.model('ProctorLog', proctorLogSchema);
