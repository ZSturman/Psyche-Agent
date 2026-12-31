import { describe, expect, it } from 'vitest';
import { needsChecking } from '@/lib/checkable';

describe('replies worth checking', () => {
  it.each([
    'Try *The Righteous Mind* by Jonathan Haidt.',
    'Try **"The Death of Ivan Ilyich"** by Leo Tolstoy.',
    'My favourite film is *Tokyo Story*.',
    'As Smith & Jones (2014) argue, it is not simple.',
    'About 32% of adults say so.',
    'A survey found that 6 in 10 agree.',
    'She wrote, "What makes loneliness so unbearable is the loss of one’s own self."',
  ])('%s', (reply) => expect(needsChecking(reply)).toBe(true));

  it.each([
    'I agree with you 100%.',
    'Read something you love and put your feet up.',
    'That is *exactly* what I mean.',
    'I said "no" and I meant it.',
    'Research your family history on a rainy day.',
  ])('leaves alone: %s', (reply) => expect(needsChecking(reply)).toBe(false));
});
