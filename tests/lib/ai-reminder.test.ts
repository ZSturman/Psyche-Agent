import { describe, expect, it } from 'vitest';
import { reminderIndexes } from '@/lib/ai-reminder';

const at = (...hours: number[]) => hours.map((h) => ({ timestamp: new Date(Date.UTC(2026, 0, 1) + h * 3_600_000).toISOString() }));

describe('the reminder that this is an AI', () => {
  it('comes first, and again after three hours of talking or a new day', () => {
    expect([...reminderIndexes([])]).toEqual([]);
    expect([...reminderIndexes(at(0, 1, 2))]).toEqual([0]);
    // Steady talk: counted from the last reminder, not from the last message.
    expect([...reminderIndexes(at(0, 1, 2, 3, 4, 5, 6))]).toEqual([0, 3, 6]);
    expect([...reminderIndexes(at(0, 0.1, 24, 24.1))]).toEqual([0, 2]);
  });
  it('survives a damaged date', () => {
    expect([...reminderIndexes([{ timestamp: 'x' }, ...at(0, 1)])]).toEqual([0, 1]);
  });
});
