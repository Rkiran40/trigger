/**
 * Calculates final examination score, negative marking deductions, and pass/fail outcome.
 */
export function evaluateAttemptScore({ assessment, questions, answers }) {
  const answerMap = new Map();
  for (const entry of answers || []) {
    answerMap.set(String(entry.questionId), entry.selectedOptionIndex);
  }

  let maxScore = 0;
  let score = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unansweredCount = 0;

  const negativeEnabled = Boolean(assessment.negativeMarkingEnabled);
  const negativeRatio = Number(assessment.negativeMarkRatio ?? 0.25);

  for (const question of questions) {
    const marks = Number(question.marks) || 1;
    maxScore += marks;

    const selected = answerMap.get(String(question._id));
    if (selected === undefined || selected === null) {
      unansweredCount += 1;
      continue;
    }

    if (Number(selected) === Number(question.correctOptionIndex)) {
      score += marks;
      correctCount += 1;
    } else {
      incorrectCount += 1;
      if (negativeEnabled) {
        score -= marks * negativeRatio;
      }
    }
  }

  const roundedScore = Math.max(0, Math.round(score * 100) / 100);
  const percentage = maxScore > 0 ? Math.round((roundedScore / maxScore) * 10000) / 100 : 0;
  const passed = percentage >= Number(assessment.passingScore ?? 40);

  return {
    score: roundedScore,
    maxScore: Math.round(maxScore * 100) / 100,
    percentage,
    passed,
    correctCount,
    incorrectCount,
    unansweredCount,
  };
}
