import { describe, it, expect } from 'vitest';
import {
  buildChatTargetId,
  getPremadeChatTargets,
  getChatTargets,
  getProfileChatTarget,
  pickRandomPremadeTargetId,
} from '@/lib/chat-targets';
import { createEmptyProfile } from '@/lib/profile';
import { PRESET_AGENT_DEFINITIONS } from '@/types/profile';

describe('buildChatTargetId', () => {
  it('joins kind and source id with a colon', () => {
    expect(buildChatTargetId('preset', 'foo')).toBe('preset:foo');
    expect(buildChatTargetId('profile', 'abc-123')).toBe('profile:abc-123');
  });
});

describe('getPremadeChatTargets', () => {
  it('returns one target per preset definition', () => {
    const targets = getPremadeChatTargets();
    expect(targets).toHaveLength(PRESET_AGENT_DEFINITIONS.length);
    expect(targets.every((t) => t.kind === 'preset')).toBe(true);
    expect(targets.every((t) => t.persona)).toBeTruthy();
  });

  it('produces stable target ids', () => {
    const a = getPremadeChatTargets();
    const b = getPremadeChatTargets();
    expect(a.map((t) => t.targetId)).toEqual(b.map((t) => t.targetId));
  });
});

describe('getProfileChatTarget', () => {
  it('builds a profile target with kind=profile', () => {
    const profile = createEmptyProfile('User');
    const target = getProfileChatTarget(profile, null);
    expect(target.kind).toBe('profile');
    expect(target.sourceId).toBe(profile.metadata.id);
    expect(target.targetId.startsWith('profile:')).toBe(true);
    expect(target.persona).toBeTruthy();
  });

  it('reuses saved persona when profileId matches', () => {
    const profile = createEmptyProfile('User');
    const target0 = getProfileChatTarget(profile, null);
    const target1 = getProfileChatTarget(profile, target0.persona);
    expect(target1.persona).toBe(target0.persona);
  });

  it('regenerates persona when saved persona is for a different profile', () => {
    const profileA = createEmptyProfile('A');
    const profileB = createEmptyProfile('B');
    const personaForA = getProfileChatTarget(profileA, null).persona;
    const target = getProfileChatTarget(profileB, personaForA);
    expect(target.persona).not.toBe(personaForA);
  });
});

describe('getChatTargets', () => {
  it('returns only presets when profile is null', () => {
    const targets = getChatTargets(null, null);
    expect(targets.every((t) => t.kind === 'preset')).toBe(true);
  });

  it('appends a profile target when profile is provided', () => {
    const profile = createEmptyProfile();
    const targets = getChatTargets(profile, null);
    expect(targets.some((t) => t.kind === 'profile')).toBe(true);
  });
});

describe('pickRandomPremadeTargetId', () => {
  it('returns a real preset id', () => {
    const id = pickRandomPremadeTargetId();
    expect(id.startsWith('preset:')).toBe(true);
    const presetIds = getPremadeChatTargets().map((t) => t.targetId);
    expect(presetIds).toContain(id);
  });
});
