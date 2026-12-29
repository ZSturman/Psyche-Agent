import { describe, it, expect } from 'vitest';
import {
  blueprintName,
  buildDefaultBlueprint,
  buildPresetBlueprint,
  getDefaultFilterConfig,
} from '@/lib/transformer';
import { createEmptyProfile } from '@/lib/profile';
import { PRESET_AGENT_DEFINITIONS } from '@/types/profile';

describe('getDefaultFilterConfig', () => {
  it('returns "any" defaults', () => {
    const cfg = getDefaultFilterConfig();
    expect(cfg.politicalDifference).toBe('any');
    expect(cfg.religiousDifference).toBe('any');
    expect(cfg.personalityOrientation).toBe('any');
    expect(cfg.moralOrientation).toBe('any');
    expect(cfg.preferredStrengths).toEqual([]);
    expect(cfg.preferredInterests).toEqual([]);
  });
});

describe('buildDefaultBlueprint', () => {
  it('builds a self-mode blueprint with neutral intensity', () => {
    const profile = createEmptyProfile();
    const bp = buildDefaultBlueprint(profile);
    expect(bp.mode).toBe('self');
    expect(bp.label).toBe('Measured Self');
    // Shown differently, because a type code alone measures nothing.
    expect(blueprintName(bp.label)).toBe('Your profile');
    expect(blueprintName('Kai')).toBe('Kai');
    expect(bp.oppositeIntensity).toBe(50);
    expect(Array.isArray(bp.availableAssessments)).toBe(true);
  });
});

describe('buildPresetBlueprint', () => {
  it('builds a preset blueprint matching the registry definition', () => {
    const preset = PRESET_AGENT_DEFINITIONS[0];
    const bp = buildPresetBlueprint(preset.id);
    expect(bp.mode).toBe('preset');
    expect(bp.presetId).toBe(preset.id);
    expect(bp.label).toBe(preset.label);
  });

  it('falls back gracefully for unknown preset id', () => {
    const bp = buildPresetBlueprint('definitely-not-a-preset');
    expect(bp.mode).toBe('preset');
    expect(bp.presetId).toBe('definitely-not-a-preset');
    expect(bp.availableAssessments).toEqual([]);
  });
});
