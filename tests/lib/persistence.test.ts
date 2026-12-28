import { beforeEach, describe, expect, it } from 'vitest';
import { getMoralQuestions } from '@/data/moral-questions';
import { getPersonalityQuestions } from '@/data/personality-questions';
import { getChatTargets } from '@/lib/chat-targets';
import { createEmptyProfile, deriveTypeCode, updateAssessment } from '@/lib/profile';
import { describeContradictions, findContradictions } from '@/lib/scoring';
import { addSavedPersona, importProfileJSON, loadAssessmentDraft, loadPersona, loadSavedPersonas, removeSavedPersona, saveAssessmentDraft, savePersona } from '@/lib/storage';
import { applyOverrides, buildDefaultBlueprint, generatePersona } from '@/lib/transformer';

const withCare = (profile: ReturnType<typeof createEmptyProfile>, care: number) => updateAssessment(profile, 'moralFoundations', { care }, 'manual');

beforeEach(() => localStorage.clear());

describe('saved persona', () => {
  it('follows profile changes and keeps hand-written sections', () => {
    const before = withCare(createEmptyProfile('Test'), 95);
    const persona = generatePersona(before, buildDefaultBlueprint(before));
    persona.userOverrides = { communicationStyle: 'Talk like a sailor.' };
    persona.systemPrompt = applyOverrides(persona);
    savePersona(persona);
    const after = loadPersona(withCare(before, 5))!;
    expect(after.moralFraming).not.toBe(persona.moralFraming);
    expect(after.systemPrompt).toContain(after.moralFraming);
    expect(after.systemPrompt).toContain('Talk like a sailor.');
  });

  it('can be copied under a name, listed in chat, and deleted', () => {
    const profile = withCare(createEmptyProfile('Test'), 95);
    addSavedPersona('  Kind me ', generatePersona(profile));
    const [copy] = loadSavedPersonas();
    expect(getChatTargets(profile, null, [copy]).at(-1)).toMatchObject({ label: 'Kind me', targetId: `saved:${copy.id}` });
    removeSavedPersona(copy.id);
    expect(loadSavedPersonas()).toEqual([]);
  });
});

it('keeps and clears an unfinished questionnaire', () => {
  saveAssessmentDraft('a', { q1: 3 });
  saveAssessmentDraft('b', { q1: 7 });
  saveAssessmentDraft('a', {});
  expect([loadAssessmentDraft('a'), loadAssessmentDraft('b')]).toEqual([{}, { q1: 7 }]);
});

describe('honest results', () => {
  const all = (questions: { id: string }[], value: number) => questions.map((q) => ({ questionId: q.id, value }));

  it('names dimensions whose answers contradict each other', () => {
    const questions = getPersonalityQuestions('full');
    expect(findContradictions('personality16', questions, all(questions, 7))).toHaveLength(5);
    expect(findContradictions('personality16', questions, all(questions, 4))).toEqual([]);
    const consistent = questions.map((q) => ({ questionId: q.id, value: q.direction === 'positive' ? 7 : 1 }));
    expect(findContradictions('personality16', questions, consistent)).toEqual([]);
    const moral = getMoralQuestions('short');
    expect(findContradictions('moralFoundations', moral, all(moral, 7))).toHaveLength(6);
    expect(describeContradictions(['Care / Harm'])).toMatch(/opposite directions \(Care \/ Harm\)/);
  });

  it('does not pick a letter for a score near the middle', () => {
    const profile = updateAssessment(createEmptyProfile('Test'), 'personality16', { extraversion: 50, intuition: 80, thinking: 47, judging: 20, assertive: 50 }, 'assessment');
    expect(deriveTypeCode(profile)).toBe('XNXP');
  });

  it('explains a broken import in plain words', () => {
    expect(() => importProfileJSON('{oops')).toThrow(/Copy the whole export/);
  });
});
