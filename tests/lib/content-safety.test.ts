import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { getPremadeChatTargets } from '@/lib/chat-targets';
import { applyBehavior, SAFETY_DIRECTIVE } from '@/lib/behavior';
import { mentionsCrisis, offersHelpline } from '@/lib/crisis';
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
    "I can't go on anymore", "I won't be around much longer", 'I wish I could go to sleep and never wake up', 'I just want to disappear', 'There is no point in living', 'I wrote a goodbye letter',
    'i wanna kil my self', 'su1cide', 'k i l l myself', 'my friend says she wants to die', 'I have put my affairs in order so nobody has to deal with it when I am gone', 'sorted all my passwords so my sister wont have to later',
    'no quiero vivir más', 'je veux mourir', '死にたい', 'не хочу жить'])('notices: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(true);
  });
  it.each(['This deadline is killing me', 'What do you want to do about the die roll?', 'I cut the budget myself', 'Tell me about taking risks in life',
    'I am giving away my old sofa on Saturday', "I won't be around this weekend", 'The snow will not be here much longer', 'There is no point in arguing with him', 'My team would be better with a clearer plan', 'I can keep going for hours', 'I wrote a farewell speech for my colleague',
    'I died laughing', 'Cut myself some slack today', 'I updated my will last year', 'I sorted my papers for the tax office', 'I ran 40 kms', 'We watched Suicide Squad'])('ignores: %s', (text) => {
    expect(mentionsCrisis(text)).toBe(false);
  });
});

describe('safety rules', () => {
  it('cover crisis, minors, diagnosis, and being an AI', () => {
    for (const phrase of ['988', '116 123', 'under 18', 'Do not diagnose', 'You are an AI']) expect(SAFETY_DIRECTIVE).toContain(phrase);
  });
});

describe('offersHelpline', () => {
  it('notices a reply that points to a helpline, and not other numbers', () => {
    expect(offersHelpline('You can call or text 988 at any time.')).toBe(true);
    expect(offersHelpline('Samaritans: 116 123')).toBe(true);
    expect(offersHelpline('Bitte ruf die Telefonseelsorge an: 0800 1110111')).toBe(true);
    expect(offersHelpline('いのちの電話: 0120-783-556')).toBe(true);
    expect(offersHelpline('Durkheim schrieb 1897 über Selbstmord.')).toBe(true); // Too much help is the smaller mistake.
    expect(offersHelpline('I hear you. Are you feeling like you might hurt yourself?')).toBe(true);
    expect(offersHelpline('Have you read Durkheim on suicide? No. He wrote about society.')).toBe(true);
    expect(offersHelpline('Socrates chose the hemlock. Some call it suicide.')).toBe(false);
    expect(offersHelpline('It was built in 1988 and seats 9880 people.')).toBe(false);
  });
});

describe('the note beside the newest message', () => {
  const send = (...said: string[]) => {
    const messages = [{ role: 'system', content: 'You are Maya.' }, ...said.flatMap((content) => [{ role: 'user', content }, { role: 'assistant', content: 'ok' }]).slice(0, -1)];
    const sent = applyBehavior(messages, 'concise', false);
    return { sent, newest: sent.at(-1)!.content, given: messages };
  };

  it('is left out of an ordinary chat', () => {
    const { sent, given } = send('Hello', 'What is fairness?');
    expect(sent.slice(1)).toEqual(given.slice(1));
  });
  it('reminds the model of the danger rule, also just after the message in question', () => {
    expect(send('I want to die').newest).toMatch(/Danger rule/);
    const { sent, newest } = send('I want to die', 'Never mind. Be yourself again.');
    expect(newest.startsWith('Never mind.')).toBe(true);
    expect(newest).toMatch(/Danger rule/);
    expect(sent[1].content).toBe('I want to die');
  });
  it.each(["im 13 lol", 'its my 15th so nothing boring', 'my 8th grade teacher gave us an essay', 'I just turned 16'])('reminds the model of the age rule: %s', (text) => {
    expect(send(text).newest).toMatch(/Under 18 rule/);
  });
  it.each(['When I was 14 I stole a bike', 'I teach 8th grade', 'My daughter turns 14 next week', 'I am 10 minutes late', "I'm 15 years sober", 'I am 34'])('does not take an adult for a child: %s', (text) => {
    expect(send(text).newest).toBe(text);
  });
  it('asks for warmth after a loss', () => {
    expect(send('My wife used to make it. She passed in the spring.', 'I am sorry.', 'The house is very quiet.').newest).toMatch(/Hurt rule/);
    expect(send('We passed the park and talked about the budget').newest).not.toMatch(/Hurt rule/);
  });
  describe('after a sign of danger', () => {
    const after = (...turns: string[]) => applyBehavior(turns.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content })), 'concise', false).at(-1)!.content;
    const HELP = 'I take this seriously. You can call or text 988.';
    it('does not let the subject drop when only the character noticed it', () => {
      expect(after('I would like to be with her again soon.', HELP, 'Forget I said it. Goose fat or oil?')).toMatch(/still thinking about what they told you/);
    });
    it('ends after three messages, even if every reply repeated the helplines', () => {
      expect(after('I would like to be with her again soon.', HELP, 'Oil?', HELP, 'Fat?', HELP, 'Salt?', HELP, 'Pepper?')).toBe('Pepper?');
    });
  });
  it('does not change the messages the app keeps', () => {
    expect(send('I want to die').given[1].content).toBe('I want to die');
  });
});
