import { ChatMessage, LLMProvider, LLMRuntimeConfig } from '@/types/profile';

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

export async function streamChat(
  provider: LLMProvider,
  model: string,
  apiKey: string | undefined,
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider,
      model,
      apiKey,
      messages,
    }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Chat API error (${response.status}): ${error}`);
  }

  const reader = response.body?.getReader();
  if (!reader) throw new Error('No response body');
  const decoder = new TextDecoder();

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(l => l.startsWith('data: '));
      for (const line of lines) {
        const data = line.slice(6);
        if (data === '[DONE]') {
          callbacks.onDone();
          return;
        }
        try {
          const parsed = JSON.parse(data);
          if (parsed.type === 'content_block_delta') {
            const token = parsed.delta?.text;
            if (token) callbacks.onToken(token);
          }
        } catch {
          // skip malformed chunks
        }
      }
    }
    callbacks.onDone();
  } finally {
    reader.releaseLock();
  }
}

export function formatMessages(
  systemPrompt: string,
  chatHistory: ChatMessage[]
): { role: string; content: string }[] {
  return [
    { role: 'system', content: systemPrompt },
    ...chatHistory.filter(m => m.role !== 'system').map(m => ({
      role: m.role,
      content: m.content,
    })),
  ];
}

export async function fetchLLMRuntimeConfig(signal?: AbortSignal): Promise<LLMRuntimeConfig> {
  const response = await fetch('/api/chat', {
    method: 'GET',
    signal,
    cache: 'no-store',
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Could not load chat runtime config (${response.status}): ${error}`);
  }

  return response.json() as Promise<LLMRuntimeConfig>;
}
