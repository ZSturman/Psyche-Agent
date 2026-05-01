import { describe, it, expect, afterEach } from 'vitest';
import {
  validateMessages,
  isProvider,
  isModelAllowed,
  isChatDisabled,
  getAppKeyAllowedProviders,
  MAX_MESSAGES,
  MAX_MESSAGE_CHARS,
  MAX_TOTAL_CHARS,
} from '@/lib/server/chat-policy';

describe('isProvider', () => {
  it.each(['openai', 'anthropic', 'groq', 'mistral', 'google'])('accepts %s', (p) => {
    expect(isProvider(p)).toBe(true);
  });

  it('rejects unknown values', () => {
    expect(isProvider('cohere')).toBe(false);
    expect(isProvider(null)).toBe(false);
    expect(isProvider(undefined)).toBe(false);
    expect(isProvider(123)).toBe(false);
  });
});

describe('isModelAllowed', () => {
  it('rejects models not in registry', () => {
    expect(isModelAllowed('openai', 'definitely-not-real')).toBe(false);
  });
});

describe('validateMessages', () => {
  it('rejects non-array input', () => {
    const r = validateMessages(null);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(400);
  });

  it('rejects empty array', () => {
    const r = validateMessages([]);
    expect(r.ok).toBe(false);
  });

  it('rejects messages array exceeding MAX_MESSAGES', () => {
    const msgs = Array.from({ length: MAX_MESSAGES + 1 }, () => ({ role: 'user', content: 'hi' }));
    const r = validateMessages(msgs);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('too many');
  });

  it('rejects invalid role', () => {
    const r = validateMessages([{ role: 'assistant_bad', content: 'x' }]);
    expect(r.ok).toBe(false);
  });

  it('rejects non-string content', () => {
    const r = validateMessages([{ role: 'user', content: 42 }]);
    expect(r.ok).toBe(false);
  });

  it('rejects per-message size overflow with 413', () => {
    const r = validateMessages([{ role: 'user', content: 'a'.repeat(MAX_MESSAGE_CHARS + 1) }]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(413);
  });

  it('rejects total size overflow with 413', () => {
    const big = 'a'.repeat(MAX_MESSAGE_CHARS);
    const count = Math.ceil(MAX_TOTAL_CHARS / MAX_MESSAGE_CHARS) + 1;
    const msgs = Array.from({ length: count }, () => ({ role: 'user', content: big }));
    const r = validateMessages(msgs);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.status).toBe(413);
  });

  it('rejects multiple system messages', () => {
    const r = validateMessages([
      { role: 'system', content: 'a' },
      { role: 'system', content: 'b' },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('multiple system');
  });

  it('rejects a system message that is not first', () => {
    const r = validateMessages([
      { role: 'user', content: 'hi' },
      { role: 'system', content: 'sys' },
    ]);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('must be first');
  });

  it('accepts a valid conversation', () => {
    const r = validateMessages([
      { role: 'system', content: 'sys' },
      { role: 'user', content: 'hi' },
      { role: 'assistant', content: 'hello' },
    ]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.messages).toHaveLength(3);
  });
});

describe('env-driven helpers', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it('isChatDisabled respects 1/true', () => {
    process.env.CHAT_DISABLED = '1';
    expect(isChatDisabled()).toBe(true);
    process.env.CHAT_DISABLED = 'true';
    expect(isChatDisabled()).toBe(true);
    process.env.CHAT_DISABLED = 'false';
    expect(isChatDisabled()).toBe(false);
    delete process.env.CHAT_DISABLED;
    expect(isChatDisabled()).toBe(false);
  });

  it('getAppKeyAllowedProviders defaults to groq only', () => {
    delete process.env.APP_KEY_PROVIDERS;
    const set = getAppKeyAllowedProviders();
    expect(set.has('groq')).toBe(true);
    expect(set.has('openai')).toBe(false);
  });

  it('getAppKeyAllowedProviders parses comma list', () => {
    process.env.APP_KEY_PROVIDERS = 'groq, openai , bogus';
    const set = getAppKeyAllowedProviders();
    expect(set.has('groq')).toBe(true);
    expect(set.has('openai')).toBe(true);
    expect(set.has('bogus' as never)).toBe(false);
  });

  it('getAppKeyAllowedProviders falls back to groq when env is all invalid', () => {
    process.env.APP_KEY_PROVIDERS = 'bogus, junk';
    const set = getAppKeyAllowedProviders();
    expect(set.has('groq')).toBe(true);
    expect(set.size).toBe(1);
  });
});
