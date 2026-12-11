import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Assessment',
      required: true,
      index: true,
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
      maxlength: 3000,
    },
    imageUrl: {
      type: String,
      trim: true,
      default: '',
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((opt) => typeof opt === 'string' && opt.trim().length > 0),
        message: 'Exactly 4 non-empty options are required.',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3,
    },
    marks: {
      type: Number,
      required: true,
      min: [0.5, 'Marks must be positive'],
      max: [100, 'Marks cannot exceed 100'],
      default: 1,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

export const Question = mongoose.model('Question', questionSchema);
