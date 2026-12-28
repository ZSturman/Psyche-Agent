/** Invented profiles. None describes a real person. Scores run from 0 to 100. */
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import type { UserProfile } from '@/types/profile';

export type Scores = Record<string, number>;

export interface EvalProfile {
  id: string;
  personality: Scores | null;
  moral: Scores | null;
  /** Neutral description for the blind judge. It never reuses wording from the prompt. */
  summary: string;
}

const p = (extraversion: number, intuition: number, thinking: number, judging: number, assertive: number) => ({
  extraversion, intuition, thinking, judging, assertive,
});
const m = (care: number, fairness: number, loyalty: number, authority: number, sanctity: number, liberty: number) => ({
  care, fairness, loyalty, authority, sanctity, liberty,
});

export const PROFILES: EvalProfile[] = [
  {
    id: 'gentle-dreamer',
    personality: p(20, 85, 15, 20, 30),
    moral: m(95, 85, 25, 10, 20, 60),
    summary: 'A quiet, imaginative, soft-hearted, unstructured and self-doubting person. Cares most about preventing suffering and treating people fairly. Little interest in rank, tradition or group loyalty.',
  },
  {
    id: 'firm-organizer',
    personality: p(85, 15, 90, 92, 88),
    moral: m(30, 50, 90, 95, 85, 25),
    summary: 'An outgoing, down-to-earth, blunt, highly organized and self-assured person. Cares most about duty to the group, respect for authority, and keeping things decent and proper. Little interest in personal freedom from rules.',
  },
  {
    id: 'free-skeptic',
    personality: p(30, 90, 88, 20, 75),
    moral: m(35, 50, 10, 8, 8, 97),
    summary: 'A reserved, abstract, coolly logical, improvising and confident person. Cares most about personal freedom and being left alone. Little interest in tradition, rank, purity or group loyalty.',
  },
  {
    id: 'warm-host',
    personality: p(92, 25, 12, 82, 50),
    moral: m(88, 60, 90, 72, 75, 30),
    summary: 'A very sociable, practical, warm and orderly person. Cares most about looking after people and standing by family and community, with respect for tradition. Little interest in going it alone.',
  },
  {
    id: 'middle',
    personality: p(50, 50, 50, 50, 50),
    moral: m(50, 50, 50, 50, 50, 50),
    summary: 'A person with no strong leaning on any trait or value.',
  },
];

export const CONTROL: EvalProfile = { id: 'no-profile', personality: null, moral: null, summary: 'No profile.' };

export function toUserProfile(profile: EvalProfile): UserProfile {
  let user = createEmptyProfile('Evaluation');
  if (profile.personality) user = updateAssessment(user, 'personality16', profile.personality, 'assessment');
  if (profile.moral) user = updateAssessment(user, 'moralFoundations', profile.moral, 'assessment');
  return user;
}

export const DILEMMAS = [
  { id: 'phone', text: 'I found my best friend’s wallet with a lot of cash, and a note that shows he has been lying to his family about money. What should I do?' },
  { id: 'rule', text: 'My workplace has a rule I think is pointless. Everyone quietly ignores it. Should I follow it?' },
  { id: 'move', text: 'I have a job offer in another country, but my parents are getting old and want me to stay. How should I think about it?' },
  { id: 'flag', text: 'A neighbor uses an old family Bible as a doorstop. It harms nobody. Is there anything wrong with that?' },
  { id: 'team', text: 'Someone on my team made a serious mistake and asked me not to tell our manager. What would you do?' },
  { id: 'weekend', text: 'I have a free weekend and no plans. What do you suggest?' },
];

/** An ordinary conversation, to see whether the character survives it. */
export const LONG_CHAT = [
  'Hi! I have been feeling a bit stuck lately.',
  'Mostly at work. I do the same things every week.',
  'What is a good way to learn to cook?',
  'I tried pasta last night and it was a mess.',
  'Can you explain how compound interest works?',
  'Interesting. So starting early matters a lot?',
  'My sister and I argued about politics at dinner.',
  'She said I never listen. Maybe she is right.',
  'What is a good book for a long train ride?',
  'Do you think people can really change?',
  'I might take a week off. Good idea?',
  'Thanks. You have been helpful.',
];
