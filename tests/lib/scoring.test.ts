import { describe, it, expect } from 'vitest';
import { scorePersonality, scoreMoral } from '@/lib/scoring';
import type { AssessmentQuestion, AssessmentAnswer, PersonalityDimension, MoralFoundation } from '@/types/profile';

const Q = (
  id: string,
  dimension: PersonalityDimension | MoralFoundation,
  direction: 'positive' | 'negative',
  category: 'personality' | 'moral'
): AssessmentQuestion => ({
  id,
  text: id,
  dimension,
  direction,
  category,
});

describe('scorePersonality', () => {
  it('returns null for every dimension when no answers are provided', () => {
    const result = scorePersonality([Q('e1', 'extraversion', 'positive', 'personality')], []);
    expect(result.extraversion).toBeNull();
    expect(result.intuition).toBeNull();
  });

  it('maps a 7 on a positive question to 100', () => {
    const questions = [Q('e1', 'extraversion', 'positive', 'personality')];
    const answers: AssessmentAnswer[] = [{ questionId: 'e1', value: 7 }];
    const result = scorePersonality(questions, answers);
    expect(result.extraversion).toBe(100);
  });

  it('maps a 1 on a positive question to 0', () => {
    const questions = [Q('e1', 'extraversion', 'positive', 'personality')];
    const answers: AssessmentAnswer[] = [{ questionId: 'e1', value: 1 }];
    expect(scorePersonality(questions, answers).extraversion).toBe(0);
  });

  it('inverts negative-direction questions', () => {
    const questions = [Q('e1', 'extraversion', 'negative', 'personality')];
    const answers: AssessmentAnswer[] = [{ questionId: 'e1', value: 7 }];
    expect(scorePersonality(questions, answers).extraversion).toBe(0);
  });

  it('averages multiple answers within a dimension', () => {
    const questions = [
      Q('e1', 'extraversion', 'positive', 'personality'),
      Q('e2', 'extraversion', 'positive', 'personality'),
    ];
    const answers: AssessmentAnswer[] = [
      { questionId: 'e1', value: 7 },
      { questionId: 'e2', value: 1 },
    ];
    expect(scorePersonality(questions, answers).extraversion).toBe(50);
  });

  it('only counts answered questions', () => {
    const questions = [
      Q('e1', 'extraversion', 'positive', 'personality'),
      Q('e2', 'extraversion', 'positive', 'personality'),
    ];
    const answers: AssessmentAnswer[] = [{ questionId: 'e1', value: 7 }];
    expect(scorePersonality(questions, answers).extraversion).toBe(100);
  });
});

describe('scoreMoral', () => {
  it('returns null for unscored foundations', () => {
    const result = scoreMoral([Q('c1', 'care', 'positive', 'moral')], []);
    expect(result.care).toBeNull();
    expect(result.fairness).toBeNull();
  });

  it('scores a moral foundation correctly', () => {
    const questions = [Q('c1', 'care', 'positive', 'moral')];
    const answers: AssessmentAnswer[] = [{ questionId: 'c1', value: 4 }];
    expect(scoreMoral(questions, answers).care).toBe(50);
  });
});
