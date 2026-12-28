import {
  ASSESSMENT_DEFINITIONS,
  ASSESSMENT_DEFINITIONS_ARRAY,
  ASSESSMENT_ORDER,
  AssessmentFieldDefinition,
  AssessmentFieldRecord,
  AssessmentFieldValue,
  AssessmentModuleRecord,
  AssessmentSourceMethod,
  AssessmentStatus,
  AssessmentSystemId,
  FieldProvenance,
  MORAL_FOUNDATIONS,
  PERSONALITY_DIMENSIONS,
  UserProfile,
  WORLDVIEW_EXTERNAL_LINKS,
  WorldviewChannel,
  WorldviewSignal,
} from '@/types/profile';

const PROFILE_VERSION = 2 as const;

const DEFAULT_WORLDVIEW_SIGNAL: WorldviewSignal = {
  manualValue: null,
  inferredValue: null,
  inferredReason: null,
  inferredConfidence: null,
  updatedAt: null,
};

function nowIso(): string {
  return new Date().toISOString();
}

function buildMissingProvenance(assessmentId: AssessmentSystemId): FieldProvenance {
  return {
    status: 'missing',
    sourceAssessment: assessmentId,
    sourceMethod: 'manual',
    updatedAt: nowIso(),
  };
}

function normalizeText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizeList(value: unknown): string[] | null {
  if (Array.isArray(value)) {
    const items = value
      .map((item) => (typeof item === 'string' ? item.trim() : ''))
      .filter(Boolean);
    return items.length ? items : null;
  }

  if (typeof value === 'string') {
    const items = value
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    return items.length ? items : null;
  }

  return null;
}

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeNumber(value: unknown, definition: AssessmentFieldDefinition): number | null {
  if (typeof value !== 'number' || Number.isNaN(value)) return null;
  const min = definition.min ?? 0;
  const max = definition.max ?? 100;
  return clamp(value, min, max);
}

function normalizeFieldValue(
  value: unknown,
  definition: AssessmentFieldDefinition
): AssessmentFieldValue {
  if (definition.kind === 'number') return normalizeNumber(value, definition);
  if (definition.kind === 'list') return normalizeList(value);
  return normalizeText(value);
}

function buildFieldRecord(
  assessmentId: AssessmentSystemId,
  definition: AssessmentFieldDefinition,
  value: AssessmentFieldValue,
  sourceMethod: AssessmentSourceMethod,
  status: AssessmentStatus,
  updatedAt: string,
  note?: string
): AssessmentFieldRecord {
  return {
    key: definition.key,
    label: definition.label,
    kind: definition.kind,
    description: definition.description,
    value,
    provenance: {
      status,
      sourceAssessment: assessmentId,
      sourceMethod,
      updatedAt,
      note,
    },
  };
}

export function deriveAssessmentStatus(
  fields: Record<string, AssessmentFieldRecord>
): AssessmentStatus {
  const records = Object.values(fields);
  if (records.some((field) => field.provenance.status === 'measured')) return 'measured';
  if (records.some((field) => field.provenance.status === 'placeholder')) return 'placeholder';
  return 'missing';
}

export function createEmptyAssessment(assessmentId: AssessmentSystemId): AssessmentModuleRecord {
  const definition = ASSESSMENT_DEFINITIONS[assessmentId];
  const fields = Object.fromEntries(
    definition.fieldDefinitions.map((fieldDefinition) => [
      fieldDefinition.key,
      {
        key: fieldDefinition.key,
        label: fieldDefinition.label,
        kind: fieldDefinition.kind,
        description: fieldDefinition.description,
        value: null,
        provenance: buildMissingProvenance(assessmentId),
      } satisfies AssessmentFieldRecord,
    ])
  ) as Record<string, AssessmentFieldRecord>;

  return {
    id: assessmentId,
    title: definition.title,
    description: definition.description,
    mode: definition.mode,
    icon: definition.icon,
    accent: definition.accent,
    status: 'missing',
    fields,
    externalLinks: definition.externalLinks,
  };
}

export function createEmptyProfile(name = 'My Profile'): UserProfile {
  const createdAt = nowIso();
  const assessments = Object.fromEntries(
    ASSESSMENT_ORDER.map((assessmentId) => [assessmentId, createEmptyAssessment(assessmentId)])
  ) as UserProfile['assessments'];

  return {
    version: PROFILE_VERSION,
    assessments,
    worldview: {
      political: { ...DEFAULT_WORLDVIEW_SIGNAL },
      religious: { ...DEFAULT_WORLDVIEW_SIGNAL },
      externalLinks: WORLDVIEW_EXTERNAL_LINKS,
    },
    metadata: {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      name,
      source: 'import',
      createdAt,
      updatedAt: createdAt,
    },
  };
}

function sourceMethodToProfileSource(sourceMethod: AssessmentSourceMethod): UserProfile['metadata']['source'] {
  if (sourceMethod === 'assessment') return 'assessment';
  if (sourceMethod === 'derived') return 'migration';
  return 'import';
}

export function buildAssessmentFromValues(
  assessmentId: AssessmentSystemId,
  values: Record<string, unknown>,
  sourceMethod: AssessmentSourceMethod,
  options?: {
    fieldStatuses?: Partial<Record<string, AssessmentStatus>>;
    summary?: string;
    note?: string;
    updatedAt?: string;
  }
): AssessmentModuleRecord {
  const definition = ASSESSMENT_DEFINITIONS[assessmentId];
  const updatedAt = options?.updatedAt ?? nowIso();

  const fields = Object.fromEntries(
    definition.fieldDefinitions.map((fieldDefinition) => {
      const normalizedValue = normalizeFieldValue(values[fieldDefinition.key], fieldDefinition);
      const explicitStatus = options?.fieldStatuses?.[fieldDefinition.key];
      const status =
        explicitStatus ??
        (normalizedValue === null ? 'missing' : 'measured');

      return [
        fieldDefinition.key,
        buildFieldRecord(
          assessmentId,
          fieldDefinition,
          normalizedValue,
          sourceMethod,
          status,
          updatedAt,
          options?.note
        ),
      ];
    })
  ) as Record<string, AssessmentFieldRecord>;

  return {
    id: assessmentId,
    title: definition.title,
    description: definition.description,
    mode: definition.mode,
    icon: definition.icon,
    accent: definition.accent,
    fields,
    status: deriveAssessmentStatus(fields),
    summary: options?.summary,
    updatedAt,
    externalLinks: definition.externalLinks,
  };
}

export function getAssessment(profile: UserProfile, assessmentId: AssessmentSystemId): AssessmentModuleRecord {
  return profile.assessments[assessmentId];
}

export function getKnownFieldCount(module: AssessmentModuleRecord): number {
  return Object.values(module.fields).filter((field) => field.value !== null).length;
}

export function getMeasuredFieldCount(module: AssessmentModuleRecord): number {
  return Object.values(module.fields).filter((field) => field.provenance.status === 'measured').length;
}

export function getNumericFieldValue(
  profile: UserProfile,
  assessmentId: AssessmentSystemId,
  fieldKey: string
): number | null {
  const field = profile.assessments[assessmentId]?.fields[fieldKey];
  return field && typeof field.value === 'number' ? field.value : null;
}

export function getTextFieldValue(
  profile: UserProfile,
  assessmentId: AssessmentSystemId,
  fieldKey: string
): string | null {
  const field = profile.assessments[assessmentId]?.fields[fieldKey];
  return field && typeof field.value === 'string' ? field.value : null;
}

export function getListFieldValue(
  profile: UserProfile,
  assessmentId: AssessmentSystemId,
  fieldKey: string
): string[] {
  const field = profile.assessments[assessmentId]?.fields[fieldKey];
  return field && Array.isArray(field.value) ? field.value : [];
}

export function getEffectiveWorldviewValue(signal: WorldviewSignal): {
  value: string | null;
  source: 'manual' | 'inferred' | 'unknown';
  confidence: number | null;
  reason: string | null;
} {
  if (signal.manualValue) {
    return {
      value: signal.manualValue,
      source: 'manual',
      confidence: null,
      reason: null,
    };
  }

  if (signal.inferredValue) {
    return {
      value: signal.inferredValue,
      source: 'inferred',
      confidence: signal.inferredConfidence,
      reason: signal.inferredReason,
    };
  }

  return {
    value: null,
    source: 'unknown',
    confidence: null,
    reason: null,
  };
}

/*
 * These inferences are suggestions for the user to accept, edit, or ignore. They
 * rest on weak, group-level survey patterns that say little about one person, so
 * they carry no confidence figure and are never sent to a model unless the user
 * adopts them as their own stated view.
 */

function inferPoliticalWorldview(profile: UserProfile): {
  value: string | null;
  confidence: number | null;
  reason: string | null;
} {
  const liberty = getNumericFieldValue(profile, 'moralFoundations', 'liberty');
  const authority = getNumericFieldValue(profile, 'moralFoundations', 'authority');
  const loyalty = getNumericFieldValue(profile, 'moralFoundations', 'loyalty');
  const care = getNumericFieldValue(profile, 'moralFoundations', 'care');
  const fairness = getNumericFieldValue(profile, 'moralFoundations', 'fairness');

  if (
    liberty !== null &&
    authority !== null &&
    liberty >= 68 &&
    authority <= 38
  ) {
    return {
      value: 'anti-authoritarian / liberty-first',
      confidence: null,
      reason: 'In surveys, people with high liberty and low authority scores more often describe themselves this way. Many do not.',
    };
  }

  if (
    care !== null &&
    fairness !== null &&
    authority !== null &&
    care >= 65 &&
    fairness >= 62 &&
    authority <= 45
  ) {
    return {
      value: 'egalitarian / progressive-leaning',
      confidence: null,
      reason: 'In surveys, people with high care and fairness and lower authority scores more often describe themselves this way. Many do not.',
    };
  }

  if (
    loyalty !== null &&
    authority !== null &&
    getNumericFieldValue(profile, 'moralFoundations', 'sanctity') !== null &&
    loyalty >= 62 &&
    authority >= 62 &&
    getNumericFieldValue(profile, 'moralFoundations', 'sanctity')! >= 58
  ) {
    return {
      value: 'traditional / communitarian-leaning',
      confidence: null,
      reason: 'In surveys, people with high loyalty, authority, and sanctity scores more often describe themselves this way. Many do not.',
    };
  }

  return {
    value: null,
    confidence: null,
    reason: null,
  };
}

function inferReligiousWorldview(profile: UserProfile): {
  value: string | null;
  confidence: number | null;
  reason: string | null;
} {
  const sanctity = getNumericFieldValue(profile, 'moralFoundations', 'sanctity');
  const authority = getNumericFieldValue(profile, 'moralFoundations', 'authority');
  const loyalty = getNumericFieldValue(profile, 'moralFoundations', 'loyalty');

  if (
    sanctity !== null &&
    authority !== null &&
    loyalty !== null &&
    sanctity >= 65 &&
    authority >= 55 &&
    loyalty >= 50
  ) {
    return {
      value: 'tradition-oriented / more religious',
      confidence: null,
      reason: 'In surveys, people with high sanctity, authority, and loyalty scores more often describe themselves this way. Many do not.',
    };
  }

  if (
    sanctity !== null &&
    sanctity <= 38
  ) {
    return {
      value: 'secular / pluralist',
      confidence: null,
      reason: 'In surveys, people with low sanctity scores more often describe themselves this way. Many do not.',
    };
  }

  return {
    value: null,
    confidence: null,
    reason: null,
  };
}

export function refreshWorldviewInferences(profile: UserProfile): UserProfile {
  const politicalInference = inferPoliticalWorldview(profile);
  const religiousInference = inferReligiousWorldview(profile);

  return {
    ...profile,
    worldview: {
      ...profile.worldview,
      externalLinks: WORLDVIEW_EXTERNAL_LINKS,
      political: {
        ...profile.worldview.political,
        inferredValue: politicalInference.value,
        inferredConfidence: politicalInference.confidence,
        inferredReason: politicalInference.reason,
      },
      religious: {
        ...profile.worldview.religious,
        inferredValue: religiousInference.value,
        inferredConfidence: religiousInference.confidence,
        inferredReason: religiousInference.reason,
      },
    },
  };
}

export function updateWorldviewSignal(
  profile: UserProfile,
  channel: WorldviewChannel,
  manualValue: string | null
): UserProfile {
  const trimmed = manualValue?.trim() || null;
  const updated = {
    ...profile,
    worldview: {
      ...profile.worldview,
      [channel]: {
        ...profile.worldview[channel],
        manualValue: trimmed,
        updatedAt: nowIso(),
      },
    },
    metadata: {
      ...profile.metadata,
      updatedAt: nowIso(),
      source: profile.metadata.source === 'assessment' ? 'hybrid' : profile.metadata.source,
    },
  };

  return refreshWorldviewInferences(updated);
}

export function updateAssessment(
  profile: UserProfile,
  assessmentId: AssessmentSystemId,
  values: Record<string, unknown>,
  sourceMethod: AssessmentSourceMethod,
  options?: {
    fieldStatuses?: Partial<Record<string, AssessmentStatus>>;
    summary?: string;
    note?: string;
  }
): UserProfile {
  const assessmentModule = buildAssessmentFromValues(assessmentId, values, sourceMethod, options);
  const metadataSource = sourceMethodToProfileSource(sourceMethod);
  const updatedAt = assessmentModule.updatedAt ?? nowIso();

  const nextProfile: UserProfile = {
    ...profile,
    assessments: {
      ...profile.assessments,
      [assessmentId]: assessmentModule,
    },
    metadata: {
      ...profile.metadata,
      updatedAt,
      source:
        profile.metadata.source === metadataSource
          ? profile.metadata.source
          : profile.metadata.source === 'migration'
          ? metadataSource
          : profile.metadata.source === metadataSource
          ? profile.metadata.source
          : 'hybrid',
    },
  };

  return refreshWorldviewInferences(nextProfile);
}

export function clearAssessment(profile: UserProfile, assessmentId: AssessmentSystemId): UserProfile {
  const updated = {
    ...profile,
    assessments: {
      ...profile.assessments,
      [assessmentId]: createEmptyAssessment(assessmentId),
    },
    metadata: {
      ...profile.metadata,
      updatedAt: nowIso(),
      source: 'hybrid' as const,
    },
  };

  return refreshWorldviewInferences(updated);
}

function buildLegacyAssessment(
  assessmentId: AssessmentSystemId,
  values: Record<string, unknown>,
  sourceMethod: AssessmentSourceMethod,
  summary?: string
): AssessmentModuleRecord {
  return buildAssessmentFromValues(assessmentId, values, sourceMethod, { summary });
}

function hydrateAssessmentRecord(
  assessmentId: AssessmentSystemId,
  rawAssessment: unknown
): AssessmentModuleRecord {
  if (!rawAssessment || typeof rawAssessment !== 'object') {
    return createEmptyAssessment(assessmentId);
  }

  const typed = rawAssessment as Partial<AssessmentModuleRecord>;
  const definition = ASSESSMENT_DEFINITIONS[assessmentId];
  const existingFields = typed.fields && typeof typed.fields === 'object' ? typed.fields : {};
  const updatedAt = typeof typed.updatedAt === 'string' ? typed.updatedAt : nowIso();
  const sourceMethod =
    typeof typed.status === 'string' && typed.status === 'placeholder'
      ? 'type-code'
      : 'import';

  const fields = Object.fromEntries(
    definition.fieldDefinitions.map((fieldDefinition) => {
      const existing = (existingFields as Record<string, Partial<AssessmentFieldRecord>>)[fieldDefinition.key];
      const normalizedValue = normalizeFieldValue(existing?.value, fieldDefinition);
      const status =
        existing?.provenance?.status ??
        (normalizedValue === null ? 'missing' : typed.status ?? 'measured');
      const method =
        existing?.provenance?.sourceMethod ??
        sourceMethod;
      const note = existing?.provenance?.note;

      return [
        fieldDefinition.key,
        buildFieldRecord(
          assessmentId,
          fieldDefinition,
          normalizedValue,
          method,
          status,
          existing?.provenance?.updatedAt ?? updatedAt,
          note
        ),
      ];
    })
  ) as Record<string, AssessmentFieldRecord>;

  return {
    id: assessmentId,
    title: definition.title,
    description: definition.description,
    mode: definition.mode,
    icon: definition.icon,
    accent: definition.accent,
    status: deriveAssessmentStatus(fields),
    fields,
    summary: typeof typed.summary === 'string' ? typed.summary : undefined,
    updatedAt,
    externalLinks: definition.externalLinks,
  };
}

function isUserProfileLike(input: unknown): input is Partial<UserProfile> {
  return !!input && typeof input === 'object' && 'assessments' in input;
}

function isLegacyProfileLike(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === 'object' && ('personality' in input || 'moral' in input);
}

/**
 * Turns a four-letter type code into rough placeholder scores. A trailing A or T,
 * which some tests add, is accepted so that people can paste the code they have.
 */
export function typeCodeToPersonalityValues(code: string): Record<string, number> {
  const upper = code.toUpperCase().replace(/[-\s]/g, '');
  return {
    extraversion: upper[0] === 'E' ? 65 : 35,
    intuition: upper[1] === 'N' ? 65 : 35,
    thinking: upper[2] === 'T' ? 65 : 35,
    judging: upper[3] === 'J' ? 65 : 35,
    assertive: upper.includes('A') ? 65 : upper.includes('T') && upper.length > 4 ? 35 : 50,
  };
}

export function deriveTypeCode(profile: UserProfile | null): string {
  if (!profile) return '—';

  const personality = profile.assessments.personality16;
  const getValue = (fieldKey: string) => {
    const field = personality.fields[fieldKey];
    return typeof field?.value === 'number' ? field.value : null;
  };

  const extraversion = getValue('extraversion');
  const intuition = getValue('intuition');
  const thinking = getValue('thinking');
  const judging = getValue('judging');

  if (extraversion === null || intuition === null || thinking === null || judging === null) {
    return 'Not yet available';
  }

  // Too close to the middle to call. X is the usual way to write that.
  const letter = (value: number, high: string, low: string) => (Math.abs(value - 50) < 5 ? 'X' : value > 50 ? high : low);
  return letter(extraversion, 'E', 'I') + letter(intuition, 'N', 'S') + letter(thinking, 'T', 'F') + letter(judging, 'J', 'P');
}

export function getAssessmentStatusLabel(status: AssessmentStatus): string {
  if (status === 'measured') return 'Completed';
  if (status === 'placeholder') return 'Default only';
  return 'Not yet taken';
}

export function getAssessmentFieldLabel(module: AssessmentModuleRecord, fieldKey: string): string {
  return module.fields[fieldKey]?.label ?? fieldKey;
}

export function getProfileCompletionSummary(profile: UserProfile): {
  measured: number;
  placeholder: number;
  missing: number;
} {
  return Object.values(profile.assessments).reduce(
    (summary, module) => {
      summary[module.status] += 1;
      return summary;
    },
    { measured: 0, placeholder: 0, missing: 0 }
  );
}

export function getAvailableAssessmentIds(profile: UserProfile): AssessmentSystemId[] {
  return ASSESSMENT_ORDER.filter((assessmentId) => profile.assessments[assessmentId].status !== 'missing');
}

export function describeAssessmentSummary(module: AssessmentModuleRecord): string {
  if (module.summary) return module.summary;

  const knownCount = getKnownFieldCount(module);
  if (knownCount === 0) return 'Not yet taken';
  if (module.status === 'placeholder') return `${knownCount} default field${knownCount === 1 ? '' : 's'}`;
  return `${knownCount} known field${knownCount === 1 ? '' : 's'}`;
}

export function ensureProfile(input: unknown): UserProfile | null {
  if (!input) return null;

  if (isUserProfileLike(input)) {
    const typed = input as Partial<UserProfile>;
    const baseProfile = createEmptyProfile(typed.metadata?.name ?? 'My Profile');
    const assessments = Object.fromEntries(
      ASSESSMENT_ORDER.map((assessmentId) => [
        assessmentId,
        hydrateAssessmentRecord(assessmentId, typed.assessments?.[assessmentId]),
      ])
    ) as UserProfile['assessments'];

    const worldview = typed.worldview ?? {};
    const hydrated: UserProfile = {
      version: PROFILE_VERSION,
      assessments,
      worldview: {
        political: {
          ...DEFAULT_WORLDVIEW_SIGNAL,
          ...(typeof worldview === 'object' && worldview && 'political' in worldview ? worldview.political as Partial<WorldviewSignal> : {}),
        },
        religious: {
          ...DEFAULT_WORLDVIEW_SIGNAL,
          ...(typeof worldview === 'object' && worldview && 'religious' in worldview ? worldview.religious as Partial<WorldviewSignal> : {}),
        },
        externalLinks: WORLDVIEW_EXTERNAL_LINKS,
      },
      metadata: {
        id: typed.metadata?.id ?? baseProfile.metadata.id,
        name: typed.metadata?.name ?? baseProfile.metadata.name,
        source: typed.metadata?.source ?? baseProfile.metadata.source,
        createdAt: typed.metadata?.createdAt ?? baseProfile.metadata.createdAt,
        updatedAt: typed.metadata?.updatedAt ?? baseProfile.metadata.updatedAt,
      },
    };

    return refreshWorldviewInferences(hydrated);
  }

  if (isLegacyProfileLike(input)) {
    const legacy = input;
    const profile = createEmptyProfile(
      typeof legacy.metadata === 'object' && legacy.metadata && 'name' in legacy.metadata
        ? String((legacy.metadata as Record<string, unknown>).name)
        : 'Migrated Profile'
    );

    const metadata = typeof legacy.metadata === 'object' && legacy.metadata ? legacy.metadata as Record<string, unknown> : {};
    const personalitySourceMethod =
      metadata.source === 'assessment' ? 'assessment' : metadata.source === 'import' ? 'import' : 'derived';
    const moralSourceMethod = personalitySourceMethod;

    const migrated: UserProfile = {
      ...profile,
      metadata: {
        id: typeof metadata.id === 'string' ? metadata.id : profile.metadata.id,
        name: typeof metadata.name === 'string' ? metadata.name : profile.metadata.name,
        source: 'migration',
        createdAt: typeof metadata.createdAt === 'string' ? metadata.createdAt : profile.metadata.createdAt,
        updatedAt: typeof metadata.updatedAt === 'string' ? metadata.updatedAt : profile.metadata.updatedAt,
      },
      assessments: {
        ...profile.assessments,
        personality16: legacy.personality
          ? buildLegacyAssessment(
              'personality16',
              legacy.personality as Record<string, unknown>,
              personalitySourceMethod
            )
          : profile.assessments.personality16,
        moralFoundations: legacy.moral
          ? buildLegacyAssessment(
              'moralFoundations',
              legacy.moral as Record<string, unknown>,
              moralSourceMethod
            )
          : profile.assessments.moralFoundations,
      },
    };

    return refreshWorldviewInferences(migrated);
  }

  return null;
}

export function buildPersonalityPlaceholderFromTypeCode(code: string): {
  values: Record<string, number>;
  fieldStatuses: Record<string, AssessmentStatus>;
  summary: string;
} {
  const values = typeCodeToPersonalityValues(code);
  const fieldStatuses = Object.fromEntries(
    PERSONALITY_DIMENSIONS.map((dimension) => [dimension.key, 'placeholder'])
  ) as Record<string, AssessmentStatus>;

  return {
    values,
    fieldStatuses,
    summary: `Imported from type code ${code.toUpperCase().trim()}`,
  };
}

export function getDimensionDisplay(
  module: AssessmentModuleRecord,
  fieldKey: string
): { left?: string; right?: string } {
  if (module.id === 'personality16') {
    const match = PERSONALITY_DIMENSIONS.find((dimension) => dimension.key === fieldKey);
    return match ? { left: match.left, right: match.right } : {};
  }

  if (module.id === 'moralFoundations') {
    const match = MORAL_FOUNDATIONS.find((dimension) => dimension.key === fieldKey);
    return match ? { left: 'Low', right: 'High' } : {};
  }

  const definition = ASSESSMENT_DEFINITIONS_ARRAY.find((item) => item.id === module.id);
  const fieldDefinition = definition?.fieldDefinitions.find((field) => field.key === fieldKey);

  if (fieldDefinition?.kind === 'number') {
    return { left: 'Low', right: 'High' };
  }

  return {};
}
