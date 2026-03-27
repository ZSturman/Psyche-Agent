import { LLMProvider, ChatMessage } from '@/types/profile';

export interface StreamCallbacks {
  onToken: (token: string) => void;
  onDone: () => void;
  onError: (error: Error) => void;
}

export async function streamChat(
  provider: LLMProvider,
  model: string,
  apiKey: string,
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  if (provider === 'openai') {
    return streamOpenAI(model, apiKey, messages, callbacks, signal);
  } else {
    return streamAnthropic(model, apiKey, messages, callbacks, signal);
  }
}

async function streamOpenAI(
  model: string,
  apiKey: string,
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages,
      stream: true,
    }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`OpenAI API error (${response.status}): ${error}`);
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
          const token = parsed.choices?.[0]?.delta?.content;
          if (token) callbacks.onToken(token);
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

async function streamAnthropic(
  model: string,
  apiKey: string,
  messages: { role: string; content: string }[],
  callbacks: StreamCallbacks,
  signal?: AbortSignal
): Promise<void> {
  // Extract system message
  const systemMsg = messages.find(m => m.role === 'system');
  const userMessages = messages
    .filter(m => m.role !== 'system')
    .map(m => ({ role: m.role as 'user' | 'assistant', content: m.content }));

  const response = await fetch('/api/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      provider: 'anthropic',
      model,
      apiKey,
      system: systemMsg?.content || '',
      messages: userMessages,
    }),
    signal,
  });

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Anthropic API error (${response.status}): ${error}`);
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
