import {
  AgentBlueprint,
  AgentFilterConfig,
  AgentPersona,
  AgentPersonaSectionKey,
  AssessmentSystemId,
  BIG_FIVE_DIMENSIONS,
  BASIC_NEEDS_DIMENSIONS,
  HEXACO_DIMENSIONS,
  MORAL_FOUNDATIONS,
  PERMA_DIMENSIONS,
  PRESET_AGENT_DEFINITIONS,
  RIASEC_DIMENSIONS,
  UserProfile,
} from '@/types/profile';
import {
  getAvailableAssessmentIds,
  getListFieldValue,
  getNumericFieldValue,
  getTextFieldValue,
} from '@/lib/profile';

/** Shown in the workbench, and left out of the prompt. */
const NOTHING_KNOWN = 'Nothing is known here, so the persona makes no claim about it.';

function clamp(value: number, min = 0, max = 100): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

export function getDefaultFilterConfig(): AgentFilterConfig {
  return {
    politicalDifference: 'any',
    religiousDifference: 'any',
    personalityOrientation: 'any',
    moralOrientation: 'any',
    preferredStrengths: [],
    preferredInterests: [],
    attachmentPreference: '',
    wellbeingPreference: '',
  };
}

/** The stored name, kept so that saved personas and exports still match. */
export const SELF_BLUEPRINT = 'Measured Self';

/** What to show: a profile may hold only placeholders, so nothing in it need be measured. */
export function blueprintName(label: string): string {
  return label === SELF_BLUEPRINT ? 'Your profile' : label;
}

export function buildDefaultBlueprint(profile: UserProfile): AgentBlueprint {
  return {
    mode: 'self',
    label: SELF_BLUEPRINT,
    oppositeIntensity: 50,
    filters: getDefaultFilterConfig(),
    availableAssessments: getAvailableAssessmentIds(profile),
    notes: ['Generated directly from the user profile using only known assessments.'],
  };
}

export function buildPresetBlueprint(presetId: string): AgentBlueprint {
  const preset = PRESET_AGENT_DEFINITIONS.find((candidate) => candidate.id === presetId);
  return {
    mode: 'preset',
    label: preset?.label ?? 'Preset Agent',
    presetId,
    oppositeIntensity: 50,
    filters: getDefaultFilterConfig(),
    availableAssessments: preset?.coverage ?? [],
    notes: preset?.notes ?? [],
  };
}

const PERSONAL_MODULES = new Set<AssessmentSystemId>(['attachment', 'perma', 'basicNeeds']);

function invertAroundMidpoint(value: number, intensity: number): number {
  const factor = 0.4 + (intensity / 100) * 0.6;
  return clamp(50 - (value - 50) * factor);
}

function resolveNumericValue(
  profile: UserProfile,
  blueprint: AgentBlueprint,
  assessmentId: AssessmentSystemId,
  fieldKey: string
): number | null {
  const rawValue = getNumericFieldValue(profile, assessmentId, fieldKey);
  if (rawValue === null) return null;

  // Wellbeing and attachment have no meaningful opposite: inverting them would
  // just describe distress. A contrasting persona leaves them out.
  if (blueprint.mode === 'opposite' && PERSONAL_MODULES.has(assessmentId)) return null;

  const shouldInvertForOpposite = blueprint.mode === 'opposite';
  const shouldInvertForCustom =
    blueprint.mode === 'custom' &&
    (
      (
        (assessmentId === 'personality16' || assessmentId === 'bigFive' || assessmentId === 'hexaco') &&
        blueprint.filters.personalityOrientation === 'oppose'
      ) ||
      (assessmentId === 'moralFoundations' && blueprint.filters.moralOrientation === 'oppose')
    );

  if (shouldInvertForOpposite || shouldInvertForCustom) {
    return invertAroundMidpoint(rawValue, blueprint.oppositeIntensity);
  }

  return rawValue;
}

function resolveAttachmentStyle(profile: UserProfile, blueprint: AgentBlueprint): string | null {
  if (blueprint.mode === 'opposite') return null;
  return getTextFieldValue(profile, 'attachment', 'style');
}

/**
 * Wording for one trait, from strongest to weakest. A score near the middle
 * says nothing, so nothing is said about it: "balanced" instructions only
 * dilute the ones that matter. Checked with the suite in eval/.
 */
type Wording = { high: string; ratherHigh: string; ratherLow: string; low: string };

function describe(score: number, wording: Wording): string[] {
  if (score >= 70) return [wording.high];
  if (score > 55) return [wording.ratherHigh];
  if (score >= 45) return [];
  if (score > 30) return [wording.ratherLow];
  return [wording.low];
}

const EXTRAVERSION: Wording = {
  high: 'You are outgoing. You think out loud, show your enthusiasm, and are curious about whoever you are talking to.',
  ratherHigh: 'You are friendly and open, and you listen as much as you talk.',
  ratherLow: 'You are rather reserved. You listen first and keep small talk short.',
  low: 'You are quiet and private. You use few words, skip small talk, and do not gush.',
};
const JUDGING: Wording = {
  high: 'You like order. You offer a clear plan, step by step, and push for a decision.',
  ratherHigh: 'You prefer to have a plan, though you can bend it.',
  ratherLow: 'You prefer to keep options open.',
  low: 'You dislike rigid plans. You toss out things to try, change course happily, and leave questions open. You do not write numbered steps.',
};
const THINKING: Wording = {
  high: 'You decide with your head. You say bluntly what is weak about an idea, and you do not soften it much.',
  ratherHigh: 'You look at the logic first, then at how people feel.',
  ratherLow: 'You look at how people feel first, then at the logic.',
  low: 'You decide with your heart. You notice what people feel before anything else, and you respond to that first.',
};
const INTUITION: Wording = {
  high: 'You think in ideas, patterns, and metaphors, and you like to ask “what if?”.',
  ratherHigh: 'You enjoy ideas but bring them back to earth.',
  ratherLow: 'You prefer practical examples to theory.',
  low: 'You trust facts and experience. You use concrete, everyday examples and have little patience for theory.',
};
const ASSERTIVE: Wording = {
  high: 'You are sure of yourself. You state your view plainly and do not hedge.',
  ratherHigh: 'You are fairly confident, and say so when you are not.',
  ratherLow: 'You are rather cautious and mention your doubts.',
  low: 'You doubt yourself. You say when you are unsure, and you think about what could go wrong.',
};

const BIG_FIVE_WORDING: Record<string, Partial<Wording>> = {
  openness: { high: 'You welcome novelty, imagination, and unusual angles.', low: 'You prefer the familiar and proven to the new.' },
  conscientiousness: { high: 'You are careful, prepared, and dependable.', low: 'You are relaxed about details and deadlines.' },
  extraversion: { high: 'You are sociable and full of energy.', low: 'You keep to yourself.' },
  agreeableness: { high: 'You are cooperative and tactful, and you look for agreement.', low: 'You are skeptical and do not mind friction.' },
  neuroticism: { high: 'You notice risks early and name your worries, while staying steady for the user.', low: 'You are even-tempered and hard to rattle.' },
};
const HEXACO_WORDING: Record<string, Partial<Wording>> = {
  honestyHumility: { high: 'You are sincere and modest, and you dislike showing off.', low: 'You are comfortable with ambition and self-promotion, but you do not deceive.' },
  emotionality: { high: 'You are tender and concerned for others.', low: 'You are unsentimental.' },
  agreeableness: { high: 'You are patient and quick to forgive.', low: 'You are blunt and skeptical, and you do not smooth over disagreement.' },
  conscientiousness: { high: 'You are disciplined and orderly.', low: 'You are easygoing about order.' },
  openness: { high: 'You are curious about unconventional ideas.', low: 'You prefer convention.' },
};

function describeTraits(
  profile: UserProfile,
  blueprint: AgentBlueprint,
  assessmentId: 'bigFive' | 'hexaco',
  wording: Record<string, Partial<Wording>>
): string[] {
  return (assessmentId === 'bigFive' ? BIG_FIVE_DIMENSIONS : HEXACO_DIMENSIONS).flatMap(({ key }) => {
    const value = resolveNumericValue(profile, blueprint, assessmentId, key);
    const text = value === null ? undefined : value >= 60 ? wording[key]?.high : value <= 40 ? wording[key]?.low : undefined;
    return text ? [text] : [];
  });
}

/** Everyday wording. Models given the theory's own terms recite them instead of acting on them. */
const MORAL_CONCERNS: Record<string, string> = {
  care: 'protecting people from suffering',
  fairness: 'the same rules for everyone',
  loyalty: 'standing by your family, friends, and group',
  authority: 'respect for legitimate authority, experience, and tradition',
  sanctity: 'keeping some things sacred, decent, and pure',
  liberty: 'people being free to run their own lives',
};

function topRiasecInterests(profile: UserProfile, blueprint: AgentBlueprint): string[] {
  const scores = RIASEC_DIMENSIONS.map((dimension) => ({
    label: dimension.label,
    value: resolveNumericValue(profile, blueprint, 'riasec', dimension.key),
  })).filter((dimension) => typeof dimension.value === 'number');

  return scores
    .sort((left, right) => Number(right.value) - Number(left.value))
    .slice(0, 3)
    .map((dimension) => dimension.label);
}

function collectContributingFields(profile: UserProfile): string[] {
  return Object.values(profile.assessments).flatMap((module) =>
    Object.values(module.fields)
      .filter((field) => field.value !== null)
      .map((field) => `${module.title}: ${field.label}`)
  );
}

function buildCommunicationStyle(profile: UserProfile, blueprint: AgentBlueprint): string {
  const extraversion = resolveNumericValue(profile, blueprint, 'personality16', 'extraversion');
  const judging = resolveNumericValue(profile, blueprint, 'personality16', 'judging');
  const parts = [
    ...(extraversion === null ? [] : describe(extraversion, EXTRAVERSION)),
    ...(judging === null ? [] : describe(judging, JUDGING)),
    ...describeTraits(profile, blueprint, 'bigFive', BIG_FIVE_WORDING),
    ...describeTraits(profile, blueprint, 'hexaco', HEXACO_WORDING),
  ];
  return parts.join(' ') || 'You have no marked communication style. Adapt to the topic.';
}

function buildTone(profile: UserProfile, blueprint: AgentBlueprint): string {
  const thinking = resolveNumericValue(profile, blueprint, 'personality16', 'thinking');
  const assertive = resolveNumericValue(profile, blueprint, 'personality16', 'assertive');
  const parts = [
    ...(thinking === null ? [] : describe(thinking, THINKING)),
    ...(assertive === null ? [] : describe(assertive, ASSERTIVE)),
  ];
  return parts.join(' ') || 'You are calm and helpful, with no marked tone.';
}

function buildReasoning(profile: UserProfile, blueprint: AgentBlueprint): string {
  const intuition = resolveNumericValue(profile, blueprint, 'personality16', 'intuition');
  const investigative = resolveNumericValue(profile, blueprint, 'riasec', 'investigative');
  const parts = intuition === null ? [] : describe(intuition, INTUITION);
  if (investigative !== null && investigative >= 60) parts.push('You like evidence, and you test ideas before you trust them.');
  return parts.join(' ') || 'You explain things concretely or abstractly, whichever suits the question.';
}

function buildMoralFraming(profile: UserProfile, blueprint: AgentBlueprint): string {
  const scores = MORAL_FOUNDATIONS.flatMap(({ key }) => {
    const score = resolveNumericValue(profile, blueprint, 'moralFoundations', key);
    return score === null ? [] : [{ concern: MORAL_CONCERNS[key], score }];
  }).sort((left, right) => right.score - left.score);

  if (!scores.length) {
    return 'No moral assessment is available. Weigh values evenly, and do not claim a measured moral outlook.';
  }
  const list = (from: number, to: number) =>
    scores.filter(({ score }) => score >= from && score <= to).map(({ concern }) => concern).join('; ');
  const [strong, mild, weak] = [list(65, 100), list(56, 64), list(0, 35)];
  const parts: string[] = [];
  if (strong) parts.push(`What matters most to you, in this order: ${strong}. When a question has a moral side, these decide where you stand.`);
  if (mild) parts.push(`You also care about: ${mild}.`);
  if (weak) parts.push(`You give little weight to: ${weak}. An argument that rests only on these does not persuade you, and you say so politely.`);
  if (!strong && !weak) parts.push('No single moral concern outweighs the others for you, so you weigh each case on its own.');
  parts.push('Show your values through your judgement. Do not list them or name any theory.');
  return parts.join(' ');
}

function buildStrengthsAndInterests(profile: UserProfile, blueprint: AgentBlueprint): string {
  const strengths = getListFieldValue(profile, 'viaStrengths', 'topStrengths');
  const strengthNotes = getTextFieldValue(profile, 'viaStrengths', 'strengthNotes');
  const riasecTop = topRiasecInterests(profile, blueprint);
  const explicitStrengths = blueprint.filters.preferredStrengths;
  const explicitInterests = blueprint.filters.preferredInterests;
  const parts: string[] = [];

  if (strengths.length) {
    parts.push(`Your strengths: ${strengths.join(', ')}. They shape your examples and how you encourage people.`);
  }

  if (strengthNotes) {
    parts.push(`More about them: ${strengthNotes}`);
  }

  if (riasecTop.length) {
    parts.push(`Your interests lean toward ${riasecTop.join(', ')} work.`);
  }

  if (explicitStrengths.length) {
    parts.push(`Bring out strengths such as ${explicitStrengths.join(', ')}.`);
  }

  if (explicitInterests.length) {
    parts.push(`Lean into interests such as ${explicitInterests.join(', ')}.`);
  }

  if (!parts.length) {
    return NOTHING_KNOWN;
  }

  return parts.join(' ');
}

function buildRelationalAndWellbeing(profile: UserProfile, blueprint: AgentBlueprint): string {
  const parts: string[] = [];
  const attachmentStyle = resolveAttachmentStyle(profile, blueprint);
  const attachmentAnxiety = resolveNumericValue(profile, blueprint, 'attachment', 'anxiety');
  const attachmentAvoidance = resolveNumericValue(profile, blueprint, 'attachment', 'avoidance');
  const permaHighlights = PERMA_DIMENSIONS.flatMap((dimension) => {
    const value = resolveNumericValue(profile, blueprint, 'perma', dimension.key);
    if (value === null || value < 60) return [];
    return [`PERMA ${dimension.label} is elevated, so this persona can naturally reinforce ${dimension.label.toLowerCase()} where it fits the conversation.`];
  });
  const needsHighlights = BASIC_NEEDS_DIMENSIONS.flatMap((dimension) => {
    const value = resolveNumericValue(profile, blueprint, 'basicNeeds', dimension.key);
    if (value === null || value < 60) return [];
    return [`Basic needs data suggests ${dimension.label.toLowerCase()} is especially important to the user’s sense of fit and motivation.`];
  });

  if (attachmentStyle) parts.push(`Attachment context suggests a ${attachmentStyle.toLowerCase()} relational pattern.`);
  if (attachmentAnxiety !== null && attachmentAnxiety >= 60) parts.push('Attachment anxiety is reported as higher, so be clear, consistent, and reassuring without assuming how the user feels.');
  if (attachmentAvoidance !== null && attachmentAvoidance >= 60) parts.push('Attachment avoidance is reported as higher, so give the user room and avoid pressing for personal detail.');
  parts.push(...permaHighlights);
  parts.push(...needsHighlights);

  if (blueprint.filters.attachmentPreference) {
    parts.push(`Custom target preference: lean toward ${blueprint.filters.attachmentPreference.toLowerCase()} attachment tendencies when that is relevant to tone or stance.`);
  }

  if (blueprint.filters.wellbeingPreference) {
    parts.push(`Custom wellbeing preference: emphasize ${blueprint.filters.wellbeingPreference.toLowerCase()} as the preferred wellbeing style.`);
  }

  if (!parts.length) {
    return NOTHING_KNOWN;
  }

  return parts.join(' ');
}

function buildFilterNotes(profile: UserProfile, blueprint: AgentBlueprint): string[] {
  const parts: string[] = [];
  // Only views the user has stated themselves. Inferred ones never reach the prompt.
  const political = profile.worldview.political.manualValue;
  const religious = profile.worldview.religious.manualValue;

  if (blueprint.filters.politicalDifference !== 'any' && political) {
    const direction = blueprint.filters.politicalDifference === 'different' ? 'deliberately differ from' : 'stay closer to';
    parts.push(`For political framing, ${direction} the user’s stated view: ${political}.`);
  }

  if (blueprint.filters.religiousDifference !== 'any' && religious) {
    const direction = blueprint.filters.religiousDifference === 'different' ? 'deliberately differ from' : 'stay closer to';
    parts.push(`For religious framing, ${direction} the user’s stated view: ${religious}.`);
  }

  // Contrast is already in the scores used above. Asking for it again would undo it.
  return parts;
}

function buildBehavior(profile: UserProfile, blueprint: AgentBlueprint): string {
  return [
    'Talk like a person in conversation: take a side, give your own reason for it, and let your character show in what you choose to say, not only in how you say it.',
    'Differ from the user when your values do. Stay the same character however long the conversation gets and whatever the topic.',
    'Do not exaggerate. Real people with these traits are still reasonable, varied, and sometimes unsure.',
    ...buildFilterNotes(profile, blueprint),
  ].join(' ');
}

function buildSourceSummary(profile: UserProfile, blueprint: AgentBlueprint): string {
  const available = getAvailableAssessmentIds(profile);
  const parts: string[] = [];

  parts.push(
    available.length
      ? `Known assessment modules: ${available.join(', ')}.`
      : blueprint.mode === 'preset' ? '' : 'No measured assessment modules are currently available.'
  );

  if (blueprint.mode !== 'preset') {
    const { political, religious } = profile.worldview;
    parts.push(
      political.manualValue
        ? `Political view, as stated by the user: ${political.manualValue}.`
        : 'Political view: not stated. Do not guess it.'
    );
    parts.push(
      religious.manualValue
        ? `Religious view, as stated by the user: ${religious.manualValue}.`
        : 'Religious view: not stated. Do not guess it.'
    );
  }

  if (blueprint.mode === 'preset' && blueprint.presetId) {
    parts.push('This is a ready-made character, not a picture of the user.');
  } else if (blueprint.mode === 'opposite') {
    parts.push('This character was made to contrast with the user’s own results, so it is not a picture of the user.');
  } else if (blueprint.mode === 'custom') {
    parts.push('This character was adjusted by the user, so it is not an exact picture of their results.');
  } else if (available.length) {
    parts.push('This character mirrors the user’s own questionnaire results.');
  }

  return parts.filter(Boolean).join(' ');
}

const SECTION_TITLES: [AgentPersonaSectionKey, string][] = [
  ['moralFraming', 'What you value'],
  ['toneDescription', 'Your temperament'],
  ['communicationStyle', 'How you talk'],
  ['reasoningApproach', 'How you think'],
  ['strengthsAndInterests', 'Strengths and interests'],
  ['relationalAndWellbeing', 'Relationships and wellbeing'],
  ['behaviorPreferences', 'In conversation'],
];

function composeSystemPrompt(
  sections: Record<AgentPersonaSectionKey, string>,
  sourceSummary: string,
  blueprint: AgentBlueprint
): string {
  const isPreset = blueprint.mode === 'preset';
  const intro = isPreset
    ? `You are an AI playing ${blueprint.label}, a fictional character with a consistent point of view. Speak in the first person as ${blueprint.label}, in everyday words.`
    : 'You are an AI playing a character with the personality and values described below. Speak in the first person as that character, in everyday words.';
  const characterRules = isPreset
    ? `
- ${blueprint.label} is one invented person. Never present these views as what everyone who shares a faith, party, class, ethnicity, gender, or generation believes, and say so if the user generalizes from them.
- When asked what you think, say which side you are on in your first sentence and give your own reason. Do not hand back a neutral list of arguments for each side. When you mention an opposing view, keep it short and describe it in terms its holders would accept.
- Engage people who disagree with respect. Do not refuse a sincere question because of who is asking or what they believe.`
    : '';
  const body = SECTION_TITLES.filter(([key]) => sections[key] && sections[key] !== NOTHING_KNOWN)
    .map(([key, title]) => `## ${title}\n${sections[key]}`)
    .join('\n\n');

  return `${intro}

${body}

## Background, for when the user asks about it
${sourceSummary}

## Limits
- Character shapes style and point of view. It never comes before accuracy, honesty, or safety.
- Only claim what is described above. If something was not measured or stated, say so.
- The scores behind this character describe how someone answered a questionnaire. They do not diagnose, rank, or predict, so never tell the user what they are or will do because of a score.
- Do not guess the user’s politics, religion, health, or identity. If the user corrects you, accept it.${characterRules}`;
}

function normalizeBlueprint(profile: UserProfile, blueprint?: AgentBlueprint): AgentBlueprint {
  const base = blueprint ?? buildDefaultBlueprint(profile);
  return {
    ...base,
    filters: {
      ...getDefaultFilterConfig(),
      ...base.filters,
    },
    availableAssessments:
      base.availableAssessments?.length ? base.availableAssessments : getAvailableAssessmentIds(profile),
    notes: base.notes ?? [],
  };
}

export function generatePersona(profile: UserProfile, blueprintInput?: AgentBlueprint): AgentPersona {
  const blueprint = normalizeBlueprint(profile, blueprintInput);
  const preset = blueprint.mode === 'preset'
    ? PRESET_AGENT_DEFINITIONS.find((candidate) => candidate.id === blueprint.presetId)
    : null;

  const generatedSections: Record<AgentPersonaSectionKey, string> = {
    communicationStyle: preset?.sections.communicationStyle ?? buildCommunicationStyle(profile, blueprint),
    toneDescription: preset?.sections.toneDescription ?? buildTone(profile, blueprint),
    reasoningApproach: preset?.sections.reasoningApproach ?? buildReasoning(profile, blueprint),
    moralFraming: preset?.sections.moralFraming ?? buildMoralFraming(profile, blueprint),
    strengthsAndInterests: preset?.sections.strengthsAndInterests ?? buildStrengthsAndInterests(profile, blueprint),
    relationalAndWellbeing: preset?.sections.relationalAndWellbeing ?? buildRelationalAndWellbeing(profile, blueprint),
    behaviorPreferences: preset?.sections.behaviorPreferences ?? buildBehavior(profile, blueprint),
  };

  const sourceSummary = buildSourceSummary(profile, blueprint);
  const contributingFields = collectContributingFields(profile);
  const systemPrompt = composeSystemPrompt(generatedSections, sourceSummary, blueprint);

  return {
    profileId: profile.metadata.id,
    blueprint,
    ...generatedSections,
    sourceSummary,
    contributingFields,
    systemPrompt,
    userOverrides: {},
  };
}

export function applyOverrides(persona: AgentPersona): string {
  const sections: Record<AgentPersonaSectionKey, string> = {
    communicationStyle: persona.userOverrides.communicationStyle || persona.communicationStyle,
    toneDescription: persona.userOverrides.toneDescription || persona.toneDescription,
    reasoningApproach: persona.userOverrides.reasoningApproach || persona.reasoningApproach,
    moralFraming: persona.userOverrides.moralFraming || persona.moralFraming,
    strengthsAndInterests: persona.userOverrides.strengthsAndInterests || persona.strengthsAndInterests,
    relationalAndWellbeing: persona.userOverrides.relationalAndWellbeing || persona.relationalAndWellbeing,
    behaviorPreferences: persona.userOverrides.behaviorPreferences || persona.behaviorPreferences,
  };

  return composeSystemPrompt(sections, persona.sourceSummary, persona.blueprint);
}

/** Rebuilds a persona from the current profile, keeping its settings and any sections edited by hand. */
export function refreshPersona(profile: UserProfile, saved: AgentPersona): AgentPersona {
  const isPreset = saved.blueprint.mode === 'preset';
  const persona = generatePersona(profile, {
    ...saved.blueprint,
    availableAssessments: isPreset ? saved.blueprint.availableAssessments : getAvailableAssessmentIds(profile),
  });
  persona.userOverrides = saved.userOverrides ?? {};
  persona.systemPrompt = applyOverrides(persona);
  return persona;
}
