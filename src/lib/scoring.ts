import {
  AssessmentAnswer,
  AssessmentQuestion,
  AssessmentSystemId,
  ASSESSMENT_DEFINITIONS_ARRAY,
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

/** On a scale of 0 to 100. Half the answers at each end would give 50. */
const SCATTERED = 40;

/**
 * Names the dimensions where someone's answers contradict each other: they
 * agreed with statements that mean the opposite, disagreed with both, or swung
 * from one end to the other between statements that mean much the same. The
 * averages then look like an ordinary result.
 */
export function findContradictions(
  assessmentId: AssessmentSystemId,
  questions: AssessmentQuestion[],
  answers: AssessmentAnswer[]
): string[] {
  const fields = ASSESSMENT_DEFINITIONS_ARRAY.find((d) => d.id === assessmentId)?.fieldDefinitions ?? [];
  return fields.flatMap(({ key, label }) => {
    const scores = questions
      .filter((q) => q.dimension === key)
      .flatMap((q) => answers.filter((a) => a.questionId === q.id).map((a) => ({ direction: q.direction, value: normalizeAnswer(a.value, q.direction) })));
    const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
    const all = scores.map((s) => s.value);
    const [forward, reversed] = (['positive', 'negative'] as const).map((d) => scores.filter((s) => s.direction === d).map((s) => s.value));
    const opposed = forward.length > 0 && reversed.length > 0 && Math.abs(mean(forward) - mean(reversed)) >= 60;
    const scattered = all.length >= 3 && Math.sqrt(mean(all.map((v) => (v - mean(all)) ** 2))) >= SCATTERED;
    return opposed || scattered ? [label] : [];
  });
}

export function describeContradictions(labels: string[]): string {
  if (!labels.length) return '';
  return ` Some answers pointed in opposite directions (${labels.join(', ')}), so do not read much into ${labels.length === 1 ? 'that score' : 'those scores'}.`;
}
