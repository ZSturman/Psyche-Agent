import { describe, expect, it, vi } from 'vitest';
import { cloudflareBaseURL, PROVIDER_ADAPTERS } from '@/lib/server/providers';

const input = {
  model: 'm',
  apiKey: 'secret',
  maxOutputTokens: 100,
  messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }],
};

describe('provider requests', () => {
  it('keeps every key out of the URL and caps every hosted reply', () => {
    for (const provider of ['openai', 'anthropic', 'groq', 'mistral', 'google'] as const) {
      const { url, headers, body } = PROVIDER_ADAPTERS[provider].request(input);
      expect(url).toMatch(/^https:/);
      expect(url).not.toContain('secret');
      expect(JSON.stringify(headers)).toContain('secret');
      expect(JSON.stringify(body)).toMatch(/"max(_completion_tokens|_tokens|OutputTokens)":100/);
    }
  });

  it('sends Cloudflare only to a well-formed account, with thinking off', () => {
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', '../../evil');
    expect(cloudflareBaseURL()).toBeUndefined();
    vi.stubEnv('CLOUDFLARE_ACCOUNT_ID', 'a1'.repeat(16));
    const { url, headers, body } = PROVIDER_ADAPTERS.cloudflare.request(input);
    expect(url).toBe(`https://api.cloudflare.com/client/v4/accounts/${'a1'.repeat(16)}/ai/v1/chat/completions`);
    expect(headers.Authorization).toBe('Bearer secret');
    expect(body).toMatchObject({ max_completion_tokens: 100, chat_template_kwargs: { enable_thinking: false } });
    vi.unstubAllEnvs();
  });

  it('puts the system prompt where Anthropic and Google expect it', () => {
    expect(PROVIDER_ADAPTERS.anthropic.request(input).body).toMatchObject({ system: 'sys', messages: [{ role: 'user' }, { role: 'assistant' }, { role: 'user' }] });
    expect(PROVIDER_ADAPTERS.google.request(input).body).toMatchObject({ system_instruction: { parts: [{ text: 'sys' }] }, contents: [{ role: 'user' }, { role: 'model' }, { role: 'user' }] });
  });
});

describe('provider events', () => {
  it('reads text, usage, and stop reasons', () => {
    const { openai, anthropic, google, mistral } = PROVIDER_ADAPTERS;
    expect(openai.read({ choices: [{ delta: { content: 'x' }, finish_reason: 'length' }] })).toMatchObject({ text: 'x', truncated: true });
    expect(mistral.read({ choices: [{ delta: { content: [{ type: 'thinking', thinking: [] }, { type: 'text', text: 'y' }] } }] }).text).toBe('y');
    expect(anthropic.read({ type: 'content_block_delta', delta: { type: 'text_delta', text: 'x' } }).text).toBe('x');
    expect(anthropic.read({ type: 'content_block_delta', delta: { type: 'thinking_delta', thinking: 'hidden' } }).text).toBeUndefined();
    expect(anthropic.read({ type: 'message_delta', delta: { stop_reason: 'refusal' }, usage: { output_tokens: 3 } })).toMatchObject({ outputTokens: 3, blocked: true });
    expect(google.read({ candidates: [{ content: { parts: [{ text: 'hidden', thought: true }, { text: 'x' }] } }], usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2, thoughtsTokenCount: 4 } }))
      .toMatchObject({ text: 'x', inputTokens: 5, outputTokens: 6 });
    expect(google.read({ promptFeedback: { blockReason: 'SAFETY' } }).blocked).toBe(true);
  });
});
