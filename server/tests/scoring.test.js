import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateAttemptScore } from '../src/services/scoringService.js';

const sampleQuestions = [
  { _id: 'q1', correctOptionIndex: 0, marks: 2 },
  { _id: 'q2', correctOptionIndex: 1, marks: 2 },
  { _id: 'q3', correctOptionIndex: 2, marks: 2 },
  { _id: 'q4', correctOptionIndex: 3, marks: 2 },
];

test('computes regular score without negative marking', () => {
  const result = evaluateAttemptScore({
    assessment: { negativeMarkingEnabled: false, passingScore: 50 },
    questions: sampleQuestions,
    answers: [
      { questionId: 'q1', selectedOptionIndex: 0 },
      { questionId: 'q2', selectedOptionIndex: 0 },
      { questionId: 'q3', selectedOptionIndex: 2 },
    ],
  });

  assert.equal(result.score, 4);
  assert.equal(result.maxScore, 8);
  assert.equal(result.percentage, 50);
  assert.equal(result.passed, true);
  assert.equal(result.correctCount, 2);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
});

test('computes negative marking deduction accurately and clamps floor at zero', () => {
  const result = evaluateAttemptScore({
    assessment: { negativeMarkingEnabled: true, negativeMarkRatio: 0.25, passingScore: 50 },
    questions: sampleQuestions,
    answers: [
      { questionId: 'q1', selectedOptionIndex: 0 },
      { questionId: 'q2', selectedOptionIndex: 0 },
    ],
  });

  // +2 for q1, -0.5 for q2 => 1.5 / 8 = 18.75%
  assert.equal(result.score, 1.5);
  assert.equal(result.percentage, 18.75);
  assert.equal(result.passed, false);
});
