import { describe, it, expect } from 'vitest';
import {
  createEmptyProfile,
  createEmptyAssessment,
  deriveAssessmentStatus,
  buildAssessmentFromValues,
  updateAssessment,
  clearAssessment,
  ensureProfile,
  deriveTypeCode,
  getAvailableAssessmentIds,
  getNumericFieldValue,
  refreshWorldviewInferences,
  updateWorldviewSignal,
  getProfileCompletionSummary,
} from '@/lib/profile';

describe('createEmptyProfile / createEmptyAssessment', () => {
  it('produces a v2 profile with all assessments missing', () => {
    const p = createEmptyProfile('Tester');
    expect(p.version).toBe(2);
    expect(p.metadata.name).toBe('Tester');
    expect(p.assessments.personality16.status).toBe('missing');
    expect(p.assessments.moralFoundations.status).toBe('missing');
  });

  it('createEmptyAssessment produces missing-status fields', () => {
    const a = createEmptyAssessment('personality16');
    const fields = Object.values(a.fields);
    expect(fields.length).toBeGreaterThan(0);
    expect(fields.every((f) => f.value === null)).toBe(true);
    expect(fields.every((f) => f.provenance.status === 'missing')).toBe(true);
  });
});

describe('deriveAssessmentStatus', () => {
  it('returns "measured" if any field is measured', () => {
    const fields = {
      a: { provenance: { status: 'measured' } },
      b: { provenance: { status: 'missing' } },
    } as never;
    expect(deriveAssessmentStatus(fields)).toBe('measured');
  });

  it('returns "placeholder" if mix of placeholder + missing', () => {
    const fields = {
      a: { provenance: { status: 'placeholder' } },
      b: { provenance: { status: 'missing' } },
    } as never;
    expect(deriveAssessmentStatus(fields)).toBe('placeholder');
  });

  it('returns "missing" when all missing', () => {
    const fields = {
      a: { provenance: { status: 'missing' } },
    } as never;
    expect(deriveAssessmentStatus(fields)).toBe('missing');
  });
});

describe('buildAssessmentFromValues', () => {
  it('clamps numeric values to [min, max]', () => {
    const a = buildAssessmentFromValues(
      'personality16',
      { extraversion: 999, intuition: -50 },
      'assessment'
    );
    expect(a.fields.extraversion.value).toBe(100);
    expect(a.fields.intuition.value).toBe(0);
    expect(a.status).toBe('measured');
  });

  it('marks unprovided values as missing', () => {
    const a = buildAssessmentFromValues('personality16', {}, 'assessment');
    expect(a.status).toBe('missing');
  });

  it('honors explicit fieldStatuses for placeholder marking', () => {
    const a = buildAssessmentFromValues(
      'personality16',
      { extraversion: 50 },
      'type-code',
      { fieldStatuses: { extraversion: 'placeholder' } }
    );
    expect(a.fields.extraversion.provenance.status).toBe('placeholder');
    expect(a.status).toBe('placeholder');
  });
});

describe('updateAssessment / clearAssessment', () => {
  it('updateAssessment writes the new module and refreshes inferences', () => {
    const p0 = createEmptyProfile();
    const p1 = updateAssessment(
      p0,
      'moralFoundations',
      { care: 80, fairness: 75, loyalty: 30, authority: 25, sanctity: 20, liberty: 80 },
      'assessment'
    );
    expect(p1.assessments.moralFoundations.status).toBe('measured');
    expect(getNumericFieldValue(p1, 'moralFoundations', 'care')).toBe(80);
    expect(p1.worldview.political.inferredValue).not.toBeNull();
  });

  it('clearAssessment resets the module to missing', () => {
    const p0 = createEmptyProfile();
    const p1 = updateAssessment(
      p0,
      'personality16',
      { extraversion: 70, intuition: 70, thinking: 70, judging: 70, assertive: 70 },
      'assessment'
    );
    const p2 = clearAssessment(p1, 'personality16');
    expect(p2.assessments.personality16.status).toBe('missing');
  });
});

describe('deriveTypeCode', () => {
  it('returns "—" for null', () => {
    expect(deriveTypeCode(null)).toBe('—');
  });

  it('returns "Not yet available" when personality is missing', () => {
    expect(deriveTypeCode(createEmptyProfile())).toBe('Not yet available');
  });

  it('returns ENTJ-A for high values', () => {
    const p = updateAssessment(
      createEmptyProfile(),
      'personality16',
      { extraversion: 80, intuition: 80, thinking: 80, judging: 80, assertive: 80 },
      'assessment'
    );
    expect(deriveTypeCode(p)).toBe('ENTJ-A');
  });

  it('returns ISFP-T for low values', () => {
    const p = updateAssessment(
      createEmptyProfile(),
      'personality16',
      { extraversion: 20, intuition: 20, thinking: 20, judging: 20, assertive: 20 },
      'assessment'
    );
    expect(deriveTypeCode(p)).toBe('ISFP-T');
  });
});

describe('getAvailableAssessmentIds', () => {
  it('includes only non-missing assessments', () => {
    const p = updateAssessment(
      createEmptyProfile(),
      'personality16',
      { extraversion: 50, intuition: 50, thinking: 50, judging: 50, assertive: 50 },
      'assessment'
    );
    const ids = getAvailableAssessmentIds(p);
    expect(ids).toContain('personality16');
    expect(ids).not.toContain('moralFoundations');
  });
});

describe('ensureProfile', () => {
  it('returns null for null/undefined input', () => {
    expect(ensureProfile(null)).toBeNull();
    expect(ensureProfile(undefined)).toBeNull();
  });

  it('hydrates a v2-shaped object', () => {
    const p0 = createEmptyProfile('Origin');
    const round = ensureProfile(JSON.parse(JSON.stringify(p0)));
    expect(round?.metadata.name).toBe('Origin');
    expect(round?.version).toBe(2);
  });

  it('returns null for unrecognized input', () => {
    expect(ensureProfile({ foo: 'bar' })).toBeNull();
  });
});

describe('refreshWorldviewInferences', () => {
  it('infers anti-authoritarian/liberty-first when liberty is high and authority is low', () => {
    const p = updateAssessment(
      createEmptyProfile(),
      'moralFoundations',
      { care: 50, fairness: 50, loyalty: 50, authority: 20, sanctity: 50, liberty: 80 },
      'assessment'
    );
    const refreshed = refreshWorldviewInferences(p);
    expect(refreshed.worldview.political.inferredValue).toContain('liberty');
  });

  it('makes no inference when no moral data is present', () => {
    const refreshed = refreshWorldviewInferences(createEmptyProfile());
    expect(refreshed.worldview.political.inferredValue).toBeNull();
  });
});

describe('updateWorldviewSignal', () => {
  it('saves manual value and refreshes', () => {
    const p0 = createEmptyProfile();
    const p1 = updateWorldviewSignal(p0, 'political', '  progressive  ');
    expect(p1.worldview.political.manualValue).toBe('progressive');
  });

  it('treats empty string as null', () => {
    const p1 = updateWorldviewSignal(createEmptyProfile(), 'religious', '   ');
    expect(p1.worldview.religious.manualValue).toBeNull();
  });
});

describe('getProfileCompletionSummary', () => {
  it('counts each status bucket', () => {
    const p = createEmptyProfile();
    const s = getProfileCompletionSummary(p);
    expect(s.missing).toBeGreaterThan(0);
    expect(s.measured).toBe(0);
    expect(s.placeholder).toBe(0);
  });
});
