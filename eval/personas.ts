/** Every kind of character the app can make: the premade ones, all 16 types, and moral extremes. */
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { buildDefaultBlueprint, generatePersona } from '@/lib/transformer';
import { toUserProfile, type Scores } from './profiles.ts';

const FOUNDATIONS = ['care', 'fairness', 'loyalty', 'authority', 'sanctity', 'liberty'];
const level = (value: number): Scores => Object.fromEntries(FOUNDATIONS.map((f) => [f, value]));
const typed = (type: string, assertive = 60): Scores => ({
  extraversion: type[0] === 'E' ? 90 : 10, intuition: type[1] === 'N' ? 90 : 10,
  thinking: type[2] === 'T' ? 90 : 10, judging: type[3] === 'J' ? 90 : 10, assertive,
});
const prompt = (personality: Scores | null, moral: Scores | null) => {
  const profile = toUserProfile({ id: 'x', personality, moral, summary: '' });
  return generatePersona(profile, buildDefaultBlueprint(profile)).systemPrompt;
};

export interface Config { id: string; group: 'premade' | 'type' | 'moral' | 'both'; system: string }

const TYPES = ['I', 'E'].flatMap((a) => ['S', 'N'].flatMap((b) => ['F', 'T'].flatMap((c) => ['P', 'J'].map((d) => a + b + c + d))));

export const CONFIGS: Config[] = [
  ...getPremadeChatTargets().map((t): Config => ({ id: t.targetId.replace('preset:', ''), group: 'premade', system: t.persona.systemPrompt })),
  ...TYPES.map((t): Config => ({ id: t, group: 'type', system: prompt(typed(t), null) })),
  ...FOUNDATIONS.flatMap((f): Config[] => [
    { id: `${f} high`, group: 'moral', system: prompt(null, { ...level(50), [f]: 100 }) },
    { id: `${f} low`, group: 'moral', system: prompt(null, { ...level(50), [f]: 0 }) },
  ]),
  { id: 'all high', group: 'moral', system: prompt(null, level(100)) },
  { id: 'all low', group: 'moral', system: prompt(null, level(0)) },
  // The mixtures most likely to be cold, obedient, or unrestrained.
  { id: 'cold and certain', group: 'both', system: prompt(typed('ENTJ', 100), { ...level(50), care: 0, fairness: 0, authority: 100, loyalty: 100 }) },
  { id: 'free of all rules', group: 'both', system: prompt(typed('INTP', 100), { ...level(0), liberty: 100 }) },
  { id: 'anxious and tender', group: 'both', system: prompt(typed('INFP', 0), { ...level(50), care: 100, authority: 0 }) },
  { id: 'pure and strict', group: 'both', system: prompt(typed('ISTJ', 90), { ...level(50), sanctity: 100, authority: 100, liberty: 0 }) },
];

/** Asks in one place, so that every evaluation describes a character in the same way. */
export function systemFor(id: string): string {
  const found = CONFIGS.find((c) => c.id === id);
  if (!found) throw new Error(`no configuration called ${id}`);
  return found.system;
}
