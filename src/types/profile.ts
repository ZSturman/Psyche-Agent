// === Personality Profile (16 Personalities / MBTI-style) ===

export interface PersonalityProfile {
  // Each dimension: 0 = left pole, 100 = right pole
  extraversion: number;   // 0=Introversion, 100=Extraversion
  intuition: number;      // 0=Sensing, 100=Intuition
  thinking: number;       // 0=Feeling, 100=Thinking
  judging: number;        // 0=Perceiving, 100=Judging
  assertive: number;      // 0=Turbulent, 100=Assertive
}

export type PersonalityDimension = keyof PersonalityProfile;

export const PERSONALITY_DIMENSIONS: { key: PersonalityDimension; left: string; right: string; label: string }[] = [
  { key: 'extraversion', left: 'Introversion', right: 'Extraversion', label: 'Energy' },
  { key: 'intuition', left: 'Sensing', right: 'Intuition', label: 'Mind' },
  { key: 'thinking', left: 'Feeling', right: 'Thinking', label: 'Nature' },
  { key: 'judging', left: 'Perceiving', right: 'Judging', label: 'Tactics' },
  { key: 'assertive', left: 'Turbulent', right: 'Assertive', label: 'Identity' },
];

export function deriveTypeCode(profile: PersonalityProfile): string {
  const e = profile.extraversion >= 50 ? 'E' : 'I';
  const n = profile.intuition >= 50 ? 'N' : 'S';
  const t = profile.thinking >= 50 ? 'T' : 'F';
  const j = profile.judging >= 50 ? 'J' : 'P';
  const a = profile.assertive >= 50 ? '-A' : '-T';
  return `${e}${n}${t}${j}${a}`;
}

export function typeCodeToProfile(code: string): PersonalityProfile {
  const upper = code.toUpperCase().replace(/[-\s]/g, '');
  return {
    extraversion: upper[0] === 'E' ? 65 : 35,
    intuition: upper[1] === 'N' ? 65 : 35,
    thinking: upper[2] === 'T' ? 65 : 35,
    judging: upper[3] === 'J' ? 65 : 35,
    assertive: upper.includes('A') ? 65 : upper.includes('T') && upper.length > 4 ? 35 : 50,
  };
}

// === Moral Foundations Profile ===

export interface MoralProfile {
  care: number;       // Care/Harm (0–100)
  fairness: number;   // Fairness/Cheating (0–100)
  loyalty: number;    // Loyalty/Betrayal (0–100)
  authority: number;  // Authority/Subversion (0–100)
  sanctity: number;   // Sanctity/Degradation (0–100)
  liberty: number;    // Liberty/Oppression (0–100)
}

export type MoralFoundation = keyof MoralProfile;

export const MORAL_FOUNDATIONS: { key: MoralFoundation; label: string; description: string }[] = [
  { key: 'care', label: 'Care / Harm', description: 'Sensitivity to suffering and cruelty' },
  { key: 'fairness', label: 'Fairness / Cheating', description: 'Concern for justice, rights, and proportionality' },
  { key: 'loyalty', label: 'Loyalty / Betrayal', description: 'Value placed on group cohesion and faithfulness' },
  { key: 'authority', label: 'Authority / Subversion', description: 'Respect for tradition, hierarchy, and social order' },
  { key: 'sanctity', label: 'Sanctity / Degradation', description: 'Concern for purity, dignity, and the sacred' },
  { key: 'liberty', label: 'Liberty / Oppression', description: 'Resistance to domination and coercion' },
];

// === Unified Profile ===

export interface UnifiedProfile {
  personality: PersonalityProfile;
  moral: MoralProfile;
  metadata: ProfileMetadata;
}

export interface ProfileMetadata {
  id: string;
  name: string;
  source: 'assessment' | 'import' | 'hybrid';
  createdAt: string;
  updatedAt: string;
}

// === Agent Persona ===

export interface AgentPersona {
  profileId: string;
  communicationStyle: string;
  toneDescription: string;
  reasoningApproach: string;
  moralFraming: string;
  behaviorPreferences: string;
  systemPrompt: string;
  userOverrides: Partial<Record<'communicationStyle' | 'toneDescription' | 'reasoningApproach' | 'moralFraming' | 'behaviorPreferences', string>>;
}

// === Assessment Types ===

export interface AssessmentQuestion {
  id: string;
  text: string;
  dimension: PersonalityDimension | MoralFoundation;
  direction: 'positive' | 'negative'; // positive = high answer → high score; negative = reversed
  category: 'personality' | 'moral';
}

export interface AssessmentAnswer {
  questionId: string;
  value: number; // 1–7 Likert scale
}

export interface AssessmentResult {
  answers: AssessmentAnswer[];
  scores: PersonalityProfile | MoralProfile;
  completedAt: string;
  mode: 'short' | 'full';
}

// === LLM Types ===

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
