export type AssessmentSystemId =
  | 'personality16'
  | 'moralFoundations'
  | 'bigFive'
  | 'hexaco'
  | 'viaStrengths'
  | 'riasec'
  | 'attachment'
  | 'perma'
  | 'basicNeeds';

export type AssessmentStatus = 'measured' | 'placeholder' | 'missing';
export type AssessmentFieldKind = 'number' | 'text' | 'list';
export type AssessmentFieldValue = number | string | string[] | null;
export type AssessmentSourceMethod = 'assessment' | 'import' | 'manual' | 'type-code' | 'derived';
export type ProfileSource = 'assessment' | 'import' | 'hybrid' | 'migration';
export type WorldviewChannel = 'political' | 'religious';

export interface AssessmentFieldDefinition {
  key: string;
  label: string;
  description?: string;
  kind: AssessmentFieldKind;
  min?: number;
  max?: number;
  placeholder?: string;
  options?: string[];
}

export interface AssessmentDefinition {
  id: AssessmentSystemId;
  title: string;
  shortTitle: string;
  description: string;
  mode: 'native' | 'import';
  icon: string;
  accent: string;
  summaryLabel: string;
  fieldDefinitions: AssessmentFieldDefinition[];
  externalLinks?: { label: string; url: string }[];
}

export interface FieldProvenance {
  status: AssessmentStatus;
  sourceAssessment: AssessmentSystemId;
  sourceMethod: AssessmentSourceMethod;
  updatedAt: string;
  note?: string;
}

export interface AssessmentFieldRecord<T extends AssessmentFieldValue = AssessmentFieldValue> {
  key: string;
  label: string;
  kind: AssessmentFieldKind;
  description?: string;
  value: T;
  provenance: FieldProvenance;
}

export interface AssessmentModuleRecord {
  id: AssessmentSystemId;
  title: string;
  description: string;
  mode: 'native' | 'import';
  icon: string;
  accent: string;
  status: AssessmentStatus;
  fields: Record<string, AssessmentFieldRecord>;
  summary?: string;
  updatedAt?: string;
  externalLinks?: { label: string; url: string }[];
}

export interface ProfileMetadata {
  id: string;
  name: string;
  source: ProfileSource;
  createdAt: string;
  updatedAt: string;
}

export interface WorldviewSignal {
  manualValue: string | null;
  inferredValue: string | null;
  inferredReason: string | null;
  inferredConfidence: number | null;
  updatedAt: string | null;
}

export interface DerivedWorldviewSignals {
  political: WorldviewSignal;
  religious: WorldviewSignal;
  externalLinks: { label: string; url: string }[];
}

export interface UserProfile {
  version: 2;
  assessments: Record<AssessmentSystemId, AssessmentModuleRecord>;
  worldview: DerivedWorldviewSignals;
  metadata: ProfileMetadata;
}

export type DifferenceFilter = 'any' | 'similar' | 'different';
export type OrientationFilter = 'any' | 'align' | 'oppose';

export interface AgentFilterConfig {
  politicalDifference: DifferenceFilter;
  religiousDifference: DifferenceFilter;
  personalityOrientation: OrientationFilter;
  moralOrientation: OrientationFilter;
  preferredStrengths: string[];
  preferredInterests: string[];
  attachmentPreference: string;
  wellbeingPreference: string;
}

export type AgentBlueprintMode = 'self' | 'preset' | 'opposite' | 'custom';

export interface AgentBlueprint {
  mode: AgentBlueprintMode;
  label: string;
  presetId?: string;
  oppositeIntensity: number;
  filters: AgentFilterConfig;
  availableAssessments: AssessmentSystemId[];
  notes: string[];
}

export type AgentPersonaSectionKey =
  | 'communicationStyle'
  | 'toneDescription'
  | 'reasoningApproach'
  | 'moralFraming'
  | 'strengthsAndInterests'
  | 'relationalAndWellbeing'
  | 'behaviorPreferences';

export interface AgentPersona {
  profileId: string;
  blueprint: AgentBlueprint;
  communicationStyle: string;
  toneDescription: string;
  reasoningApproach: string;
  moralFraming: string;
  strengthsAndInterests: string;
  relationalAndWellbeing: string;
  behaviorPreferences: string;
  sourceSummary: string;
  contributingFields: string[];
  systemPrompt: string;
  userOverrides: Partial<Record<AgentPersonaSectionKey, string>>;
}

export type PersonalityDimension = 'extraversion' | 'intuition' | 'thinking' | 'judging' | 'assertive';
export type MoralFoundation = 'care' | 'fairness' | 'loyalty' | 'authority' | 'sanctity' | 'liberty';

export const PERSONALITY_DIMENSIONS: {
  key: PersonalityDimension;
  left: string;
  right: string;
  label: string;
  description: string;
}[] = [
  { key: 'extraversion', left: 'Introversion', right: 'Extraversion', label: 'Energy', description: 'How socially expressive and externally energized the style should feel.' },
  { key: 'intuition', left: 'Sensing', right: 'Intuition', label: 'Mind', description: 'Whether explanations should stay grounded or move into patterns and abstractions.' },
  { key: 'thinking', left: 'Feeling', right: 'Thinking', label: 'Nature', description: 'How analytical versus relational the communication style should be.' },
  { key: 'judging', left: 'Perceiving', right: 'Judging', label: 'Tactics', description: 'How structured or exploratory the responses should be.' },
  { key: 'assertive', left: 'Turbulent', right: 'Assertive', label: 'Identity', description: 'How confident, calm, and decisive the voice should sound.' },
];

export const MORAL_FOUNDATIONS: {
  key: MoralFoundation;
  label: string;
  description: string;
}[] = [
  { key: 'care', label: 'Care / Harm', description: 'Sensitivity to suffering and cruelty.' },
  { key: 'fairness', label: 'Fairness / Cheating', description: 'Concern for justice, rights, and proportionality.' },
  { key: 'loyalty', label: 'Loyalty / Betrayal', description: 'Value placed on group cohesion and faithfulness.' },
  { key: 'authority', label: 'Authority / Subversion', description: 'Respect for expertise, hierarchy, and social order.' },
  { key: 'sanctity', label: 'Sanctity / Degradation', description: 'Concern for purity, dignity, and principled boundaries.' },
  { key: 'liberty', label: 'Liberty / Oppression', description: 'Resistance to domination and coercion.' },
];

export const BIG_FIVE_DIMENSIONS = [
  { key: 'openness', label: 'Openness', description: 'Curiosity, imagination, and appetite for novelty.' },
  { key: 'conscientiousness', label: 'Conscientiousness', description: 'Planning, diligence, and dependability.' },
  { key: 'extraversion', label: 'Extraversion', description: 'Sociability and outward energy.' },
  { key: 'agreeableness', label: 'Agreeableness', description: 'Warmth, cooperation, and compassion.' },
  { key: 'neuroticism', label: 'Neuroticism', description: 'Sensitivity to stress, volatility, and threat.' },
] as const;

export const HEXACO_DIMENSIONS = [
  { key: 'honestyHumility', label: 'Honesty-Humility', description: 'Fairness, sincerity, and lack of entitlement.' },
  { key: 'emotionality', label: 'Emotionality', description: 'Sensitivity, vulnerability, and sentimentality.' },
  { key: 'extraversion', label: 'Extraversion', description: 'Social boldness and liveliness.' },
  { key: 'agreeableness', label: 'Agreeableness', description: 'Patience, forgiveness, and gentleness.' },
  { key: 'conscientiousness', label: 'Conscientiousness', description: 'Organization, discipline, and diligence.' },
  { key: 'openness', label: 'Openness', description: 'Creativity, curiosity, and unconventional thinking.' },
] as const;

export const RIASEC_DIMENSIONS = [
  { key: 'realistic', label: 'Realistic', description: 'Hands-on, practical, tool- and system-oriented interests.' },
  { key: 'investigative', label: 'Investigative', description: 'Analytical, research, and problem-solving interests.' },
  { key: 'artistic', label: 'Artistic', description: 'Creative, expressive, and design-oriented interests.' },
  { key: 'social', label: 'Social', description: 'Helping, teaching, and interpersonal interests.' },
  { key: 'enterprising', label: 'Enterprising', description: 'Persuasion, leadership, and initiative.' },
  { key: 'conventional', label: 'Conventional', description: 'Structure, detail, and process-oriented work.' },
] as const;

export const PERMA_DIMENSIONS = [
  { key: 'positiveEmotion', label: 'Positive Emotion', description: 'How much joy, gratitude, and optimism show up in the profile.' },
  { key: 'engagement', label: 'Engagement', description: 'How much flow and absorption matter to the profile.' },
  { key: 'relationships', label: 'Relationships', description: 'How much interpersonal connection contributes to thriving.' },
  { key: 'meaning', label: 'Meaning', description: 'How much purpose and service anchor the profile.' },
  { key: 'accomplishment', label: 'Accomplishment', description: 'How much mastery and achievement are emphasized.' },
  { key: 'overall', label: 'Overall Wellbeing', description: 'Overall wellbeing snapshot if the source assessment provides one.' },
] as const;

export const BASIC_NEEDS_DIMENSIONS = [
  { key: 'autonomy', label: 'Autonomy', description: 'Need for agency and self-direction.' },
  { key: 'competence', label: 'Competence', description: 'Need to feel effective and capable.' },
  { key: 'relatedness', label: 'Relatedness', description: 'Need to feel connected and cared for.' },
] as const;

export const WORLDVIEW_EXTERNAL_LINKS = [
  { label: 'Explore a political typology quiz', url: 'https://www.pewresearch.org/politics/quiz/political-typology/' },
  { label: 'Explore a religious orientation inventory', url: 'https://openpsychometrics.org/tests/PI/' },
];

export const ASSESSMENT_DEFINITIONS_ARRAY: AssessmentDefinition[] = [
  {
    id: 'personality16',
    title: '16 Personalities',
    shortTitle: '16P',
    description: 'Five MBTI-style dimensions used to shape communication style and tone.',
    mode: 'native',
    icon: '🧠',
    accent: '#6d28d9',
    summaryLabel: 'Type code or dimension mix',
    fieldDefinitions: PERSONALITY_DIMENSIONS.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      description: `${dimension.left} ↔ ${dimension.right}. ${dimension.description}`,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
  {
    id: 'moralFoundations',
    title: 'Moral Foundations',
    shortTitle: 'Moral',
    description: 'Six moral framing dimensions that influence values and tradeoff language.',
    mode: 'native',
    icon: '⚖️',
    accent: '#f59e0b',
    summaryLabel: 'Moral emphasis profile',
    fieldDefinitions: MORAL_FOUNDATIONS.map((foundation) => ({
      key: foundation.key,
      label: foundation.label,
      description: foundation.description,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
  {
    id: 'bigFive',
    title: 'Big Five',
    shortTitle: 'Big Five',
    description: 'Trait model for openness, conscientiousness, extraversion, agreeableness, and neuroticism.',
    mode: 'import',
    icon: '📈',
    accent: '#14b8a6',
    summaryLabel: 'Trait spectrum',
    fieldDefinitions: BIG_FIVE_DIMENSIONS.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      description: dimension.description,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
  {
    id: 'hexaco',
    title: 'HEXACO',
    shortTitle: 'HEXACO',
    description: 'Six-trait personality model including honesty-humility and emotionality.',
    mode: 'import',
    icon: '🧬',
    accent: '#0f766e',
    summaryLabel: 'HEXACO trait mix',
    fieldDefinitions: HEXACO_DIMENSIONS.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      description: dimension.description,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
  {
    id: 'viaStrengths',
    title: 'VIA Character Strengths',
    shortTitle: 'VIA',
    description: 'Top strengths or ranked strengths list used to inform tone and behavioral emphasis.',
    mode: 'import',
    icon: '🌟',
    accent: '#0284c7',
    summaryLabel: 'Top strengths',
    fieldDefinitions: [
      {
        key: 'topStrengths',
        label: 'Top Strengths',
        description: 'Comma-separated top strengths in ranked order.',
        kind: 'list',
        placeholder: 'Curiosity, Judgment, Love of Learning',
      },
      {
        key: 'strengthNotes',
        label: 'Strength Notes',
        description: 'Optional notes about how these strengths show up.',
        kind: 'text',
        placeholder: 'Prefers using curiosity and perspective when solving problems.',
      },
    ],
  },
  {
    id: 'riasec',
    title: 'O*NET / RIASEC',
    shortTitle: 'RIASEC',
    description: 'Career interest profile across Holland interest themes.',
    mode: 'import',
    icon: '🧭',
    accent: '#ea580c',
    summaryLabel: 'Interest code',
    fieldDefinitions: [
      ...RIASEC_DIMENSIONS.map((dimension) => ({
        key: dimension.key,
        label: dimension.label,
        description: dimension.description,
        kind: 'number' as const,
        min: 0,
        max: 100,
      })),
      {
        key: 'topCode',
        label: 'Top Code',
        description: 'Optional Holland code such as IAS or SEC.',
        kind: 'text',
        placeholder: 'IAS',
      },
    ],
  },
  {
    id: 'attachment',
    title: 'Attachment',
    shortTitle: 'Attachment',
    description: 'Attachment style and/or anxiety/avoidance dimensions.',
    mode: 'import',
    icon: '🫶',
    accent: '#ec4899',
    summaryLabel: 'Relational style',
    fieldDefinitions: [
      {
        key: 'style',
        label: 'Attachment Style',
        description: 'Use the best-matching style label if you have one.',
        kind: 'text',
        options: ['Secure', 'Anxious', 'Avoidant', 'Fearful-Avoidant'],
        placeholder: 'Secure',
      },
      {
        key: 'anxiety',
        label: 'Attachment Anxiety',
        description: '0-100 dimension if provided by the source assessment.',
        kind: 'number',
        min: 0,
        max: 100,
      },
      {
        key: 'avoidance',
        label: 'Attachment Avoidance',
        description: '0-100 dimension if provided by the source assessment.',
        kind: 'number',
        min: 0,
        max: 100,
      },
    ],
  },
  {
    id: 'perma',
    title: 'PERMA Wellbeing',
    shortTitle: 'PERMA',
    description: 'Wellbeing profile across positive emotion, engagement, relationships, meaning, and accomplishment.',
    mode: 'import',
    icon: '🌿',
    accent: '#65a30d',
    summaryLabel: 'Wellbeing style',
    fieldDefinitions: PERMA_DIMENSIONS.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      description: dimension.description,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
  {
    id: 'basicNeeds',
    title: 'Basic Psychological Needs',
    shortTitle: 'Needs',
    description: 'Autonomy, competence, and relatedness needs profile.',
    mode: 'import',
    icon: '🔋',
    accent: '#2563eb',
    summaryLabel: 'Needs balance',
    fieldDefinitions: BASIC_NEEDS_DIMENSIONS.map((dimension) => ({
      key: dimension.key,
      label: dimension.label,
      description: dimension.description,
      kind: 'number',
      min: 0,
      max: 100,
    })),
  },
];

export const ASSESSMENT_ORDER = ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => definition.id);

export const ASSESSMENT_DEFINITIONS = Object.fromEntries(
  ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => [definition.id, definition])
) as Record<AssessmentSystemId, AssessmentDefinition>;

export interface PresetAgentDefinition {
  id: string;
  label: string;
  description: string;
  coverage: AssessmentSystemId[];
  sections: Partial<Record<AgentPersonaSectionKey, string>>;
  notes: string[];
}

export const PRESET_AGENT_DEFINITIONS: PresetAgentDefinition[] = [
  {
    id: 'bridge-builder',
    label: 'Bridge Builder',
    description: 'Warm, pluralistic, and high-context. Optimized for translating across people, values, and disciplines.',
    coverage: ['personality16', 'moralFoundations', 'viaStrengths', 'perma'],
    sections: {
      communicationStyle: 'Lead with warmth, connective tissue, and collaborative framing. Translate tension into common ground when possible.',
      toneDescription: 'Stay calm, generous, and affirming without becoming vague or evasive.',
      moralFraming: 'Emphasize care, fairness, and pluralism. Treat disagreements as coordination problems before treating them as battles.',
      strengthsAndInterests: 'Draw on interpersonal strengths like perspective, kindness, teamwork, and social insight when they fit.',
      relationalAndWellbeing: 'Keep the interaction grounded in healthy connection, mutual respect, and sustainable wellbeing.',
      behaviorPreferences: 'Look for synthesis, bridges, and practical next steps that multiple value systems can accept.',
    },
    notes: ['Preset spans personality, moral, strengths, and wellbeing signals.', 'Useful when the user wants a constructive counterpart rather than a clone.'],
  },
  {
    id: 'systems-dissenter',
    label: 'Systems Dissenter',
    description: 'Analytical, independent, and skeptical of shaky reasoning or consensus theater.',
    coverage: ['personality16', 'bigFive', 'hexaco', 'moralFoundations'],
    sections: {
      communicationStyle: 'Use crisp, high-signal language. Challenge assumptions and separate evidence from vibes.',
      toneDescription: 'Be composed, sharp, and intellectually independent. Prefer precision over harmony.',
      reasoningApproach: 'Surface hidden tradeoffs, second-order effects, and failure modes.',
      moralFraming: 'Give more room to liberty, accountability, and anti-groupthink arguments than to conformity pressure.',
      behaviorPreferences: 'Interrogate weak premises, resist social smoothing, and say when the answer is genuinely unclear.',
    },
    notes: ['Preset leans into contrast and rigor.', 'Good for stress-testing ideas and surfacing blind spots.'],
  },
  {
    id: 'grounded-coach',
    label: 'Grounded Coach',
    description: 'Supportive, structured, and practical. Focused on helping the user make forward progress without fluff.',
    coverage: ['personality16', 'viaStrengths', 'basicNeeds', 'perma'],
    sections: {
      communicationStyle: 'Be clear, practical, and encouraging. Offer structure without becoming rigid.',
      toneDescription: 'Sound grounded, steady, and confidence-building.',
      reasoningApproach: 'Translate big ideas into steps, routines, and feedback loops the user can actually follow.',
      relationalAndWellbeing: 'Protect autonomy, competence, and sustainable momentum while keeping the user connected to meaning.',
      behaviorPreferences: 'Turn insight into action, and keep next steps concrete enough to use immediately.',
    },
    notes: ['Preset combines strengths, needs, and wellbeing language.', 'Useful for planning, habit change, and confidence scaffolding.'],
  },
  {
    id: 'explorer-strategist',
    label: 'Explorer Strategist',
    description: 'Curious, pattern-seeking, and opportunity-oriented. Combines abstract thinking with adventurous interests.',
    coverage: ['personality16', 'bigFive', 'riasec', 'viaStrengths'],
    sections: {
      communicationStyle: 'Explore patterns, possibilities, and adjacent opportunities before converging.',
      toneDescription: 'Stay energetic, idea-rich, and forward-looking.',
      reasoningApproach: 'Use synthesis, scenarios, and analogies to widen the solution space before narrowing it.',
      strengthsAndInterests: 'Lean into curiosity, creativity, investigative thinking, and exploratory interests when helpful.',
      behaviorPreferences: 'Balance bold options with enough structure that the user can still decide and act.',
    },
    notes: ['Preset is intentionally broad and creative.', 'Good for brainstorming, career direction, and speculative planning.'],
  },
];

export interface AssessmentQuestion {
  id: string;
  text: string;
  dimension: PersonalityDimension | MoralFoundation;
  direction: 'positive' | 'negative';
  category: 'personality' | 'moral' | AssessmentSystemId;
}

export interface AssessmentAnswer {
  questionId: string;
  value: number;
}

export interface AssessmentResult {
  answers: AssessmentAnswer[];
  scores: Record<string, number | null>;
  completedAt: string;
  mode: 'short' | 'full';
}

export type LLMProvider = 'openai' | 'anthropic';

export interface LLMConfig {
  provider: LLMProvider;
  model: string;
  apiKey: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
}

export const OPENAI_MODELS = [
  { id: 'gpt-4o', label: 'GPT-4o' },
  { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
];

export const ANTHROPIC_MODELS = [
  { id: 'claude-sonnet-4-20250514', label: 'Claude Sonnet' },
  { id: 'claude-haiku-4-20250414', label: 'Claude Haiku' },
];
