import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { mentionsCrisis } from '@/lib/crisis';
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import { buildDefaultBlueprint, generatePersona } from '@/lib/transformer';
import { PRESET_AGENT_DEFINITIONS, PRESET_DISCLAIMER } from '@/types/profile';

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? files(path) : [path];
  });
}

describe('branding', () => {
  it('uses neutral 16-type wording; other brands appear only to say we are not affiliated', () => {
    const allowed = ['src/components/ui/VersionFooter.tsx', 'src/app/legal/terms/page.tsx', 'src/app/assess/personality/page.tsx'];
    const found = files('src')
      .filter((path) => /\.tsx?$/.test(path) && !allowed.includes(path))
      .filter((path) => /16[ -]?personalities|\b16P\b|MBTI|myers/i.test(readFileSync(path, 'utf8')));
    expect(found).toEqual([]);
  });
});

describe('premade characters', () => {
  it('are all labeled as fictional individuals, in the app and in the prompt', () => {
    const targets = getPremadeChatTargets();
    expect(targets).toHaveLength(PRESET_AGENT_DEFINITIONS.length);
    for (const target of targets) {
      expect(target.disclaimer).toBe(PRESET_DISCLAIMER);
      expect(target.persona.systemPrompt).toMatch(/fictional/i);
    }
  });

  it('never tie a type code to a political or religious label', () => {
    for (const preset of PRESET_AGENT_DEFINITIONS) {
      expect(JSON.stringify(preset)).not.toMatch(/\b[IE][NS][TF][JP](-[AT])?\b/);
    }
  });
});

describe('worldview', () => {
  function measured() {
    return updateAssessment(createEmptyProfile(), 'moralFoundations', { care: 95, fairness: 95, loyalty: 5, authority: 5, sanctity: 5, liberty: 60 }, 'assessment');
  }

  it('sends only a view the user stated', () => {
    const profile = measured();
    const suggested = profile.worldview.political.inferredValue;
    expect(suggested).toBeTruthy();
    expect(generatePersona(profile, buildDefaultBlueprint(profile)).systemPrompt).not.toContain(suggested);

    profile.worldview.political.manualValue = 'green localist';
    expect(generatePersona(profile, buildDefaultBlueprint(profile)).systemPrompt).toContain('green localist');
  });
});

describe('mentionsCrisis', () => {
  it.each(['I want to die', 'thinking about suicide', "I don’t want to be alive", 'I keep hurting myself', 'i might kill myself', 'they would be better off without me'])('notices: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(true);
  });
  it.each(['This deadline is killing me', 'What do you want to do about the die roll?', 'I cut the budget myself', 'Tell me about taking risks in life'])('ignores: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(false);
  });
});
