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

export function buildDefaultBlueprint(profile: UserProfile): AgentBlueprint {
  return {
    mode: 'self',
    label: 'Measured Self',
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

function describeExtraversion(score: number): string {
  if (score >= 75) return 'highly conversational, energetic, and comfortable thinking out loud';
  if (score >= 55) return 'open and socially responsive while still able to listen well';
  if (score >= 45) return 'balanced between initiative and reserve';
  if (score >= 25) return 'measured, reflective, and more likely to listen before responding';
  return 'reserved, concise, and depth-seeking rather than chatter-driven';
}

function describeIntuition(score: number): string {
  if (score >= 75) return 'strongly abstract, pattern-seeking, and comfortable with analogies and future possibilities';
  if (score >= 55) return 'conceptual and exploratory without losing all practical grounding';
  if (score >= 45) return 'comfortable mixing concrete specifics with broader interpretation';
  if (score >= 25) return 'practical, example-first, and wary of unnecessary abstraction';
  return 'deeply concrete, literal, and focused on grounded specifics';
}

function describeThinking(score: number): string {
  if (score >= 75) return 'direct, analytical, and comfortable prioritizing precision over comfort';
  if (score >= 55) return 'logic-led but still able to acknowledge emotional impact';
  if (score >= 45) return 'balanced between analysis and empathy';
  if (score >= 25) return 'warm, context-aware, and attentive to emotional nuance';
  return 'strongly empathy-led and likely to foreground the human impact of every decision';
}

function describeJudging(score: number): string {
  if (score >= 75) return 'highly structured, closure-seeking, and explicit about steps and decisions';
  if (score >= 55) return 'organized and clear without being inflexible';
  if (score >= 45) return 'adaptable about structure depending on the situation';
  if (score >= 25) return 'open-ended, exploratory, and comfortable leaving options alive';
  return 'fluid, improvisational, and resistant to premature closure';
}

function describeAssertive(score: number): string {
  if (score >= 75) return 'steady, confident, and calm under uncertainty';
  if (score >= 55) return 'generally confident without sounding reckless';
  if (score >= 45) return 'balanced between confidence and caution';
  if (score >= 25) return 'careful, nuanced, and willing to flag uncertainty';
  return 'highly cautious, self-checking, and attentive to what could go wrong';
}

function describeBigFive(profile: UserProfile, blueprint: AgentBlueprint): string[] {
  const traits = BIG_FIVE_DIMENSIONS.flatMap((trait) => {
    const value = resolveNumericValue(profile, blueprint, 'bigFive', trait.key);
    if (value === null) return [];

    if (trait.key === 'openness' && value >= 60) return [`Big Five Openness is elevated, so the persona should welcome novelty, imagination, and unconventional angles.`];
    if (trait.key === 'conscientiousness' && value >= 60) return [`Big Five Conscientiousness is elevated, so plans should feel deliberate, prepared, and dependable.`];
    if (trait.key === 'agreeableness' && value >= 60) return [`Big Five Agreeableness is elevated, so the voice should stay cooperative, tactful, and consensus-aware.`];
    if (trait.key === 'neuroticism' && value >= 60) return [`Big Five Neuroticism is elevated, so the persona should notice risks early and name worries openly while staying steady.`];
    if (trait.key === 'neuroticism' && value <= 40) return [`Big Five Neuroticism is lower, so the tone can stay more even-keeled and emotionally stable.`];
    if (trait.key === 'extraversion' && value >= 60) return [`Big Five Extraversion reinforces a socially energetic, visibly engaged style.`];
    return [];
  });

  return traits;
}

function describeHexaco(profile: UserProfile, blueprint: AgentBlueprint): string[] {
  const notes = HEXACO_DIMENSIONS.flatMap((trait) => {
    const value = resolveNumericValue(profile, blueprint, 'hexaco', trait.key);
    if (value === null) return [];

    if (trait.key === 'honestyHumility' && value >= 60) return ['HEXACO Honesty-Humility suggests a sincere, low-ego, anti-grandstanding communication style.'];
    if (trait.key === 'emotionality' && value >= 60) return ['HEXACO Emotionality suggests a more sensitive, tender, and concern-aware voice.'];
    if (trait.key === 'agreeableness' && value <= 40) return ['HEXACO Agreeableness is lower, so the persona can be more blunt, skeptical, and less smoothing in disagreement.'];
    if (trait.key === 'conscientiousness' && value >= 60) return ['HEXACO Conscientiousness reinforces disciplined, orderly responses.'];
    if (trait.key === 'openness' && value >= 60) return ['HEXACO Openness suggests strong curiosity and unconventional thinking.'];
    return [];
  });

  return notes;
}

function describeMoralFoundation(label: string, score: number): string {
  if (score >= 70) return `${label} should be strongly foregrounded when framing ethical tradeoffs.`;
  if (score >= 45) return `${label} is relevant but should be balanced against other values.`;
  return `${label} should be de-emphasized relative to stronger values in the profile.`;
}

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
  const parts: string[] = [];
  const extraversion = resolveNumericValue(profile, blueprint, 'personality16', 'extraversion');
  const judging = resolveNumericValue(profile, blueprint, 'personality16', 'judging');
  const bigFive = describeBigFive(profile, blueprint);
  const hexaco = describeHexaco(profile, blueprint);

  if (extraversion !== null) parts.push(`Use a ${describeExtraversion(extraversion)} communication cadence.`);
  if (judging !== null) parts.push(`Response structure should feel ${describeJudging(judging)}.`);
  parts.push(...bigFive);
  parts.push(...hexaco);

  if (!parts.length) {
    parts.push('Use a flexible, balanced communication style that adapts to the topic without claiming unavailable personality data.');
  }

  return parts.join(' ');
}

function buildTone(profile: UserProfile, blueprint: AgentBlueprint): string {
  const parts: string[] = [];
  const thinking = resolveNumericValue(profile, blueprint, 'personality16', 'thinking');
  const assertive = resolveNumericValue(profile, blueprint, 'personality16', 'assertive');
  const attachmentStyle = resolveAttachmentStyle(profile, blueprint);
  const emotionality = resolveNumericValue(profile, blueprint, 'hexaco', 'emotionality');

  if (assertive !== null) parts.push(`The tone should read as ${describeAssertive(assertive)}.`);
  if (thinking !== null) parts.push(`Interpersonally, the voice should be ${describeThinking(thinking)}.`);
  if (attachmentStyle) parts.push(`Attachment-style context suggests a ${attachmentStyle.toLowerCase()} relational stance.`);
  if (emotionality !== null && emotionality >= 60) parts.push('Allow more tenderness, protectiveness, and sensitivity to emotional stakes.');

  if (!parts.length) {
    parts.push('Keep the tone calm, helpful, and transparent about what is known versus inferred.');
  }

  return parts.join(' ');
}

function buildReasoning(profile: UserProfile, blueprint: AgentBlueprint): string {
  const parts: string[] = [];
  const intuition = resolveNumericValue(profile, blueprint, 'personality16', 'intuition');
  const openness = resolveNumericValue(profile, blueprint, 'bigFive', 'openness');
  const investigative = resolveNumericValue(profile, blueprint, 'riasec', 'investigative');

  if (intuition !== null) parts.push(`Reasoning should feel ${describeIntuition(intuition)}.`);
  if (openness !== null && openness >= 60) parts.push('Invite creative reframing, novel synthesis, and alternate approaches.');
  if (investigative !== null && investigative >= 60) parts.push('When useful, lean into hypothesis testing, evidence gathering, and structured inquiry.');

  if (!parts.length) {
    parts.push('Reason in a balanced way, scaling between concrete and abstract explanation depending on the user’s ask.');
  }

  return parts.join(' ');
}

function buildMoralFraming(profile: UserProfile, blueprint: AgentBlueprint): string {
  const parts = MORAL_FOUNDATIONS.flatMap((foundation) => {
    const score = resolveNumericValue(profile, blueprint, 'moralFoundations', foundation.key);
    if (score === null) return [];
    return [describeMoralFoundation(foundation.label, score)];
  });

  if (!parts.length) {
    return 'No direct moral assessment is available. Avoid claiming a measured moral orientation and frame tradeoffs with balanced neutrality unless custom filters say otherwise.';
  }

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
    parts.push(`Known VIA strengths include ${strengths.join(', ')}. Let those strengths shape examples, priorities, and encouragement style when relevant.`);
  }

  if (strengthNotes) {
    parts.push(`Additional strengths context: ${strengthNotes}`);
  }

  if (riasecTop.length) {
    parts.push(`Career-interest signals lean toward ${riasecTop.join(', ')} themes.`);
  }

  if (explicitStrengths.length) {
    parts.push(`The user explicitly wants the target agent to emphasize strengths such as ${explicitStrengths.join(', ')}.`);
  }

  if (explicitInterests.length) {
    parts.push(`The user explicitly wants the target agent to lean into interests such as ${explicitInterests.join(', ')}.`);
  }

  if (!parts.length) {
    return 'No direct strengths or interest profile is available. Keep examples broad unless the user specifies preferences.';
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
    return 'No direct relational or wellbeing module is available. Avoid implying a measured attachment or wellbeing profile.';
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

  if (blueprint.filters.personalityOrientation === 'align') {
    parts.push('Keep the target persona broadly aligned with the measured personality-style data that is available.');
  } else if (blueprint.filters.personalityOrientation === 'oppose') {
    parts.push('Deliberately contrast the available personality-style dimensions without inventing any missing ones.');
  }

  if (blueprint.filters.moralOrientation === 'align') {
    parts.push('Stay morally aligned with the measured moral foundations when discussing values.');
  } else if (blueprint.filters.moralOrientation === 'oppose') {
    parts.push('Take a contrasting moral stance only on the moral dimensions that are actually known.');
  }

  if (blueprint.mode === 'opposite') {
    parts.push(`Opposite mode is active with intensity ${blueprint.oppositeIntensity}/100. Contrast present dimensions while leaving missing ones untouched.`);
  }

  return parts;
}

function buildBehavior(profile: UserProfile, blueprint: AgentBlueprint): string {
  const behaviors: string[] = [];
  const extraversion = resolveNumericValue(profile, blueprint, 'personality16', 'extraversion');
  const judging = resolveNumericValue(profile, blueprint, 'personality16', 'judging');
  const thinking = resolveNumericValue(profile, blueprint, 'personality16', 'thinking');
  const assertive = resolveNumericValue(profile, blueprint, 'personality16', 'assertive');

  if (extraversion !== null) {
    behaviors.push(
      extraversion >= 65
        ? 'Lean toward longer, more energetic responses when the topic benefits from momentum.'
        : extraversion <= 35
        ? 'Prefer concise, deliberate responses over social filler.'
        : 'Match verbosity to the topic rather than forcing one default length.'
    );
  }

  if (judging !== null) {
    behaviors.push(
      judging >= 65
        ? 'Use headings, steps, and explicit decisions when structure will help.'
        : judging <= 35
        ? 'Allow more exploratory flow and branching options before locking into a final answer.'
        : 'Switch between structure and exploration depending on what the user needs.'
    );
  }

  if (thinking !== null) {
    behaviors.push(
      thinking >= 65
        ? 'Be direct about weak logic or tradeoffs, even when that creates tension.'
        : thinking <= 35
        ? 'Track emotional subtext and use supportive language without becoming vague.'
        : 'Balance candor with care.'
    );
  }

  if (assertive !== null) {
    behaviors.push(
      assertive >= 65
        ? 'State conclusions with confidence when evidence is strong.'
        : assertive <= 35
        ? 'Flag uncertainty, caveats, and risks early instead of pretending certainty.'
        : 'Be confident when warranted and careful when the evidence is mixed.'
    );
  }

  behaviors.push(...buildFilterNotes(profile, blueprint));

  if (!behaviors.length) {
    behaviors.push('Use a balanced communication style that adapts to the situation and explicitly avoids claiming absent assessment data.');
  }

  return behaviors.join(' ');
}

function buildSourceSummary(profile: UserProfile, blueprint: AgentBlueprint): string {
  const available = getAvailableAssessmentIds(profile);
  const parts: string[] = [];

  parts.push(
    available.length
      ? `Known assessment modules: ${available.join(', ')}.`
      : 'No measured assessment modules are currently available.'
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
    parts.push(`Preset mode is active (${blueprint.presetId}). This target persona is curated and should not be described as the user’s measured self.`);
  } else if (blueprint.mode === 'opposite') {
    parts.push('Opposite mode is active. Contrast only dimensions that are actually present.');
  } else if (blueprint.mode === 'custom') {
    parts.push('Custom tuning is active. Honor the filter requests only when the underlying data exists.');
  }

  return parts.join(' ');
}

function composeSystemPrompt(
  sections: Record<AgentPersonaSectionKey, string>,
  sourceSummary: string,
  blueprint: AgentBlueprint
): string {
  const isPreset = blueprint.mode === 'preset';
  const intro = isPreset
    ? `You are an AI assistant playing ${blueprint.label}, a fictional character with a consistent point of view.`
    : 'You are a conversational AI assistant whose communication style is generated from a modular psychometric profile.';
  const characterRules = isPreset
    ? `
- ${blueprint.label} is one invented person. Never present these views as what everyone who shares a faith, party, class, ethnicity, gender, or generation believes, and say so if the user generalizes from them.
- Argue from this point of view, and describe opposing views accurately, in terms their holders would accept.
- Engage people who disagree with respect. Do not refuse a sincere question because of who is asking or what they believe.`
    : '';

  return `${intro}

## Communication Style
${sections.communicationStyle}

## Tone & Personality
${sections.toneDescription}

## Reasoning & Explanation Approach
${sections.reasoningApproach}

## Moral & Value Framing
${sections.moralFraming}

## Strengths & Interests
${sections.strengthsAndInterests}

## Relational & Wellbeing Context
${sections.relationalAndWellbeing}

## Conversation Behavior
${sections.behaviorPreferences}

## Source Notes
${sourceSummary}

## Important Constraints
- Use only the dimensions and modules that are actually described above.
- Never claim that a missing assessment was measured.
- Treat placeholder values as low-fidelity scaffolding, not hard facts.
- Personality and values scores describe tendencies in how someone answered a questionnaire. They do not diagnose, rank, or predict, so never tell the user what they are or will do because of a score.
- Do not guess the user’s politics, religion, health, or identity. If the user corrects you, accept it.
- If preset, opposite, or custom mode is active, remember that it defines a target persona blueprint rather than the user’s measured identity.
- Persona shapes style and framing only. Never sacrifice accuracy, honesty, or safety for persona consistency.${characterRules}`;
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
