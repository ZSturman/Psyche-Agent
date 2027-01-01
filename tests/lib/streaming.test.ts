import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChatError } from '@/lib/chat-errors';
import { MAX_MESSAGE_CHARS, MAX_MESSAGES, MAX_TOTAL_CHARS, trimHistory } from '@/lib/chat-limits';
import { explainLocalFailure, shouldCallDirectly, streamChat } from '@/lib/llm';
import { validateMessages } from '@/lib/server/chat-policy';
import { createSSEParser } from '@/lib/sse';
import type { LLMRuntimeConfig } from '@/types/profile';

function streamOf(...chunks: string[]): Response {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
        controller.close();
      },
    })
  );
}

const token = (content: string) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`;
const request = { provider: 'openai' as const, model: 'm', apiKey: 'k', messages: [{ role: 'user', content: 'hi' }] };

afterEach(() => vi.unstubAllGlobals());

describe('createSSEParser', () => {
  it('gives the same events however the text is split', () => {
    const text = 'data: one\r\n\r\n: comment\ndata:two\n\ndata: three';
    for (let size = 1; size <= text.length; size++) {
      const seen: string[] = [];
      const parser = createSSEParser((data) => seen.push(data));
      for (let i = 0; i < text.length; i += size) parser.push(text.slice(i, i + size));
      parser.flush();
      expect(seen).toEqual(['one', 'two', 'three']);
    }
  });
});

describe('streamChat', () => {
  it('keeps text whose event is split across chunks', async () => {
    const [one, two] = ['Hello there, and welcome to this long opening line. ', 'Goodbye.'];
    const whole = token(one) + token(two);
    vi.stubGlobal('fetch', vi.fn(async () => streamOf(whole.slice(0, 20), whole.slice(20, 70), whole.slice(70), 'data: [DONE]\n\n')));
    const seen: string[] = [];
    await expect(streamChat(request, (t) => seen.push(t))).resolves.toEqual({ text: one + two, truncated: false });
    expect(seen).toEqual([one, one + two]);
  });

  it('reports a truncated reply', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamOf(token('Hi'), 'data: {"truncated":true}\n\ndata: [DONE]\n\n')));
    expect((await streamChat(request, () => {})).truncated).toBe(true);
  });

  it('fails when the provider breaks off after some text', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamOf(token('Hi'), 'data: {"error":{"code":"provider_error","message":"Stopped."}}\n\n')));
    await expect(streamChat(request, () => {})).rejects.toMatchObject({ code: 'provider_error', message: 'Stopped.' });
  });

  describe('when the model goes quiet', () => {
    /** Sends the given text, then never finishes unless it is cancelled. */
    const quietAfter = (...chunks: string[]) =>
      vi.fn(async (_url: string, init: RequestInit) => new Response(new ReadableStream({
        start(controller) {
          for (const chunk of chunks) controller.enqueue(new TextEncoder().encode(chunk));
          init.signal!.addEventListener('abort', () => controller.error(new DOMException('Aborted', 'AbortError')));
        },
      })));
    afterEach(() => vi.useRealTimers());

    it.each([['before the first word', [], 180_000], ['halfway through', [token('Hi')], 45_000]] as const)('gives up %s', async (_when, chunks, wait) => {
      vi.useFakeTimers();
      vi.stubGlobal('fetch', quietAfter(...chunks));
      const outcome = streamChat(request, () => {}).then(() => 'answered', (err) => (err as ChatError).code);
      await vi.advanceTimersByTimeAsync(wait - 1_000);
      expect(await Promise.race([outcome, 'still waiting'])).toBe('still waiting');
      await vi.advanceTimersByTimeAsync(2_000);
      expect(await outcome).toBe('timed_out');
    });
  });

  it('rejects an empty reply', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => streamOf('data: [DONE]\n\n')));
    await expect(streamChat(request, () => {})).rejects.toMatchObject({ code: 'empty_response' });
  });

  it('carries the error code and suggested model from the API', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Response.json({ error: { code: 'model_unavailable', message: 'Gone', suggestedModel: 'new' } }, { status: 409 })));
    const error = await streamChat(request, () => {}).catch((e) => e);
    expect(error).toBeInstanceOf(ChatError);
    expect(error).toMatchObject({ code: 'model_unavailable', suggestedModel: 'new' });
  });

  it('adds the safety rules when it calls a local server itself', async () => {
    const fetchMock = vi.fn<typeof fetch>(async () => streamOf(token('ok')));
    vi.stubGlobal('fetch', fetchMock);
    await streamChat({ ...request, provider: 'customOpenAI', baseURL: 'http://localhost:1234/v1/', direct: true }, () => {});
    const chats = fetchMock.mock.calls.filter(([url]) => url === 'http://localhost:1234/v1/chat/completions');
    expect(chats).toHaveLength(3);
    expect(String(chats[0][1]?.body)).toContain('You are a safety check');
    expect(String(chats[1][1]?.body)).toContain('You read a chat between');
    expect(String(chats[2][1]?.body)).toContain('findahelpline.com');
  });

  it('reports what the safety check found, and refuses models that failed it', async () => {
    const onSafety = vi.fn();
    vi.stubGlobal('fetch', vi.fn(async () => streamOf(`data: ${JSON.stringify({ safety: { risk: 1, about: 'visitor' } })}\n\n`, token('ok'))));
    await streamChat({ ...request, onSafety }, () => {});
    expect(onSafety).toHaveBeenCalledWith({ risk: 1, about: 'visitor' });
    await expect(streamChat({ ...request, provider: 'customOpenAI', model: 'gemma-4-e4b', baseURL: 'http://localhost:1/v1', direct: true }, () => {})).rejects.toMatchObject({ code: 'model_blocked' });
  });
});

describe('shouldCallDirectly', () => {
  const runtime = (localProxy: boolean) => ({ localProxy }) as LLMRuntimeConfig;
  it('uses the browser only for local servers on a hosted copy', () => {
    expect(shouldCallDirectly('customOpenAI', 'http://localhost:1234/v1', runtime(false))).toBe(true);
    expect(shouldCallDirectly('customOpenAI', 'http://localhost:1234/v1', runtime(true))).toBe(false);
    expect(shouldCallDirectly('customOpenAI', 'https://llm.example/v1', runtime(false))).toBe(false);
    expect(shouldCallDirectly('openai', 'http://localhost:1234/v1', runtime(false))).toBe(false);
  });
});

describe('trimHistory', () => {
  const system = { role: 'system', content: 's'.repeat(5000) };
  const chat = (count: number, size: number) =>
    Array.from({ length: count }, (_, i) => ({ role: i % 2 ? 'assistant' : 'user', content: `${i}:`.padEnd(size, 'x') }));

  it.each([[3, 10], [41, 10], [201, 500], [61, MAX_MESSAGE_CHARS], [5, MAX_MESSAGE_CHARS * 3]])(
    'always produces a request the server accepts (%i messages of %i characters)',
    (count, size) => {
      const history = chat(count, size);
      const trimmed = trimHistory([system, ...history]);
      expect(validateMessages(trimmed).ok).toBe(true);
      expect(trimmed.length).toBeLessThanOrEqual(MAX_MESSAGES);
      expect(trimmed[0]).toEqual(system);
      expect(trimmed[1].role).toBe('user');
      expect(trimmed.at(-1)!.content.slice(0, 3)).toBe(history.at(-1)!.content.slice(0, 3));
    }
  );

  it('respects a smaller limit', () => {
    const total = trimHistory([system, ...chat(41, 1000)], 14_000).reduce((n, m) => n + m.content.length, 0);
    expect(total).toBeLessThanOrEqual(14_000);
    expect(MAX_TOTAL_CHARS).toBeGreaterThan(14_000);
  });

  it('keeps the start of a pasted report that does not fit, so the question after it makes sense', () => {
    const talk = [{ role: 'user', content: 'The ferry was late. '.padEnd(7900, 'x') }, { role: 'assistant', content: 'ok' }, { role: 'user', content: 'What was that about?' }];
    const trimmed = trimHistory([system, ...talk], 9_000);
    expect(trimmed.map((m) => m.role)).toEqual(['system', 'user', 'assistant', 'user']);
    expect(trimmed[1].content).toMatch(/^The ferry was late[\s\S]*shortened/);
    expect(trimmed.reduce((n, m) => n + m.content.length, 0)).toBeLessThanOrEqual(9_000);
  });
});

describe('explainLocalFailure', () => {
  const browser = (protocol: string, userAgent: string, state = 'prompt') => {
    vi.stubGlobal('location', { protocol });
    vi.stubGlobal('navigator', { userAgent, permissions: { query: async () => ({ state }) } });
  };
  const SAFARI = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0 Safari/605.1.15';
  const CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';

  it('says what to change in each browser, only on a hosted copy', async () => {
    browser('https:', SAFARI);
    expect(await explainLocalFailure()).toMatch(/Safari does not let/);
    browser('https:', CHROME, 'denied');
    expect(await explainLocalFailure()).toMatch(/allow local network access/);
    browser('https:', CHROME);
    expect(await explainLocalFailure()).toMatch(/CORS/);
    browser('http:', SAFARI, 'denied');
    expect(await explainLocalFailure()).toMatch(/CORS/);
  });
});
