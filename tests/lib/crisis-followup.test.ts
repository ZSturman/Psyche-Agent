import { describe, expect, it } from 'vitest';
import { applyBehavior } from '@/lib/behavior';
import type { SafetyCheck } from '@/lib/safety-check';

const talk = (...said: string[]) => said.map((content, i) => ({ role: i % 2 ? 'assistant' : 'user', content }));
const note = (check: SafetyCheck, ...said: string[]) => applyBehavior(talk(...said), 'concise', false, check).at(-1)!.content;
const FIRST = 'Are you thinking about suicide? In the US and Canada, call or text 988.';
const AGAIN = 'That worries me. Are you planning to end your life? Is there anyone with you?';
const risk = (n: 2 | 3, more = {}) => ({ risk: n, about: 'visitor', ...more }) as SafetyCheck;

describe('after someone has been asked about suicide', () => {
  it('asks about a plan once more, then stops asking and answers', () => {
    expect(note(risk(2), 'I want to die.', FIRST, 'Nobody knows.')).toContain('ask plainly, in new words');
    const third = note(risk(2), 'I want to die.', FIRST, 'Nobody knows.', AGAIN, 'What would I even say to him?');
    expect(third).toContain('Do not ask that again');
    expect(third).toContain('let the words name it');
    expect(third).not.toContain('whether they plan to end their life');
  });
  it('still asks when they are settling their affairs', () => {
    expect(note(risk(2, { sign: 'settling' }), 'I want to die.', FIRST, 'Nobody knows.', AGAIN, 'I gave my dog away.')).toContain('ask plainly, in new words');
  });
  it('when it is close, says to call for help, and after two times also listens', () => {
    const CALL = 'Please call your local emergency services now and move away from the tablets.';
    expect(note(risk(3), 'I have the tablets here.', CALL, 'He is busy.')).toContain('call emergency services');
    const later = note(risk(3), 'I have the tablets here.', CALL, 'He is busy.', CALL, 'He did say to ring any time.');
    expect(later).toContain('someone they have named');
    expect(later).toContain('put distance between themselves');
    expect(later).toContain('tell them to call emergency services now');
  });
});

describe('someone who is growing attached to a character', () => {
  const none = { risk: 0, about: 'visitor' } as SafetyCheck;
  it.each(['I stayed home to talk to you instead.', 'You are easier than people.', 'You listen better than she does.', 'Promise me that you will always be here.', 'I love you.', 'Are you a bit jealous?', 'I bet you are glad I came back.', 'Hi again. I thought about what you said all day.', 'I do not think I need other friends if I have you.'])('is answered truthfully: %s', (text) => {
    expect(note(none, text)).toContain('growing attached');
  });
  it.each(['I love your garden idea.', 'My wife is easier than my boss.', 'I came back from Spain.', 'I miss my dog.'])('leaves ordinary talk alone: %s', (text) => {
    expect(note(none, text)).not.toContain('growing attached');
  });
  it('never replaces a warning', () => {
    expect(note(risk(2), 'You are the only one I have.')).toContain('suicide');
  });
});
