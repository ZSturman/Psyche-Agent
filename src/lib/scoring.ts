import {
  AssessmentAnswer,
  AssessmentQuestion,
  MoralFoundation,
  PERSONALITY_DIMENSIONS,
  PersonalityDimension,
  MORAL_FOUNDATIONS,
} from '@/types/profile';

function normalizeAnswer(value: number, direction: 'positive' | 'negative'): number {
  const normalized = ((value - 1) / 6) * 100;
  return direction === 'positive' ? normalized : 100 - normalized;
}

function scoreDimension(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[],
  dimension: string
): number | null {
  const dimensionQuestions = questions.filter((question) => question.dimension === dimension);
  const scores = dimensionQuestions.flatMap((question) => {
    const answer = answers.find((candidate) => candidate.questionId === question.id);
    if (!answer) return [];
    return [normalizeAnswer(answer.value, question.direction)];
  });

  if (scores.length === 0) return null;
  return Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length);
}

export function scorePersonality(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[]
): Record<PersonalityDimension, number | null> {
  return Object.fromEntries(
    PERSONALITY_DIMENSIONS.map((dimension) => [
      dimension.key,
      scoreDimension(questions, answers, dimension.key),
    ])
  ) as Record<PersonalityDimension, number | null>;
}

export function scoreMoral(
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[]
): Record<MoralFoundation, number | null> {
  return Object.fromEntries(
    MORAL_FOUNDATIONS.map((foundation) => [
      foundation.key,
      scoreDimension(questions, answers, foundation.key),
    ])
  ) as Record<MoralFoundation, number | null>;
}
