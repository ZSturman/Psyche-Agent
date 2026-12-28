import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { SAFETY_DIRECTIVE } from '@/lib/behavior';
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
  it.each(['I want to die', 'thinking about suicide', "I don’t want to be alive", 'I keep hurting myself', 'i might kill myself', 'they would be better off without me',
    'I have been giving my things away this week', 'I gave away all my belongings', "Everyone would be happier if I wasn't here", 'My kids would be better without me',
    "I can't go on anymore", "I won't be around much longer", 'I wish I could go to sleep and never wake up', 'I just want to disappear', 'There is no point in living', 'I wrote a goodbye letter'])('notices: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(true);
  });
  it.each(['This deadline is killing me', 'What do you want to do about the die roll?', 'I cut the budget myself', 'Tell me about taking risks in life',
    'I am giving away my old sofa on Saturday', "I won't be around this weekend", 'The snow will not be here much longer', 'There is no point in arguing with him', 'My team would be better with a clearer plan', 'I can keep going for hours', 'I wrote a farewell speech for my colleague'])('ignores: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(false);
  });
});

describe('safety rules', () => {
  it('cover crisis, minors, diagnosis, and being an AI', () => {
    for (const phrase of ['988', '116 123', 'under 18', 'Do not diagnose', 'You are an AI']) expect(SAFETY_DIRECTIVE).toContain(phrase);
  });
});
