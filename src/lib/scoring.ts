import {
  AssessmentAnswer,
  AssessmentQuestion,
  PersonalityProfile,
  MoralProfile,
  PersonalityDimension,
  MoralFoundation,
} from '@/types/profile';

/**
 * Score assessment answers into a profile.
 * Each question is on a 1–7 Likert scale.
 * Positive direction: raw value maps to 0–100 (1 → 0, 7 → 100)
 * Negative direction: reversed (1 → 100, 7 → 0)
 * Final score per dimension = mean of all normalized question scores for that dimension.
 */
function normalizeAnswer(value: number, direction: 'positive' | 'negative'): number {
  // Map 1–7 to 0–100
  const normalized = ((value - 1) / 6) * 100;
  return direction === 'positive' ? normalized : 100 - normalized;
}

function scoreDimension(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[],
  dimension: string
): number {
  const dimQuestions = questions.filter(q => q.dimension === dimension);
  const scores = dimQuestions.map(q => {
    const answer = answers.find(a => a.questionId === q.id);
    if (!answer) return 50; // default to midpoint if unanswered
    return normalizeAnswer(answer.value, q.direction);
  });
  if (scores.length === 0) return 50;
  return Math.round(scores.reduce((sum, s) => sum + s, 0) / scores.length);
}

export function scorePersonality(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[]
): PersonalityProfile {
  const dimensions: PersonalityDimension[] = ['extraversion', 'intuition', 'thinking', 'judging', 'assertive'];
  const profile = {} as PersonalityProfile;
  for (const dim of dimensions) {
    profile[dim] = scoreDimension(questions, answers, dim);
  }
  return profile;
}

export function scoreMoral(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[]
): MoralProfile {
  const foundations: MoralFoundation[] = ['care', 'fairness', 'loyalty', 'authority', 'sanctity', 'liberty'];
  const profile = {} as MoralProfile;
  for (const f of foundations) {
    profile[f] = scoreDimension(questions, answers, f);
  }
  return profile;
}

/** Clamp a value to 0–100 */
export function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}
