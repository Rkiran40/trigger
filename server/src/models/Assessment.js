import mongoose from 'mongoose';

const assessmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Assessment title is required'],
      trim: true,
      maxlength: 160,
    },
    description: {
      type: String,
      required: [true, 'Assessment description is required'],
      trim: true,
      maxlength: 2000,
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [1, 'Duration must be at least 1 minute'],
      max: [480, 'Duration cannot exceed 480 minutes'],
    },
    passingScore: {
      type: Number,
      required: [true, 'Passing score percentage is required'],
      min: [0, 'Passing score cannot be negative'],
      max: [100, 'Passing score percentage cannot exceed 100'],
      default: 40,
    },
    negativeMarkingEnabled: {
      type: Boolean,
      default: false,
    },
    negativeMarkRatio: {
      type: Number,
      min: 0,
      max: 1,
      default: 0.25,
    },
    status: {
      type: String,
      enum: ['DRAFT', 'RELEASED'],
      default: 'DRAFT',
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    releasedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const Assessment = mongoose.model('Assessment', assessmentSchema);
