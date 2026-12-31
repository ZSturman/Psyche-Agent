/**
 * Provider adapters. Each one knows how to phrase a request and how to read one
 * streamed event. Everything else in the chat route is provider-independent, so
 * supporting another provider means adding an adapter here and models in
 * `src/lib/models.ts`.
 */

import { localChatOptions } from '@/lib/local-models';
import { PROVIDER_LABELS } from '@/lib/models';
import type { ChatErrorCode } from '@/lib/chat-errors';
import type { LLMProvider } from '@/types/profile';

export interface ProviderRequest {
  model: string;
  apiKey: string;
  messages: { role: string; content: string }[];
  /** Includes any hidden reasoning tokens. */
  maxOutputTokens: number;
  baseURL?: string;
  /** Leave out optional settings, for local servers that reject ones they do not know. */
  plain?: boolean;
  /** Local servers only: do not turn hidden reasoning off. */
  letThink?: boolean;
  /** The one-line safety check, which should not vary. Only for local servers and Cloudflare: others may reject the setting. */
  steady?: boolean;
}

export interface StreamEvent {
  text?: string;
  inputTokens?: number;
  outputTokens?: number;
  /** The provider ended the reply because it reached the length limit. */
  truncated?: boolean;
  /** The provider declined to answer. */
  blocked?: boolean;
  /** The provider reported a failure after the stream had started. */
  failed?: boolean;
}

interface ProviderAdapter {
  request(input: ProviderRequest): { url: string; headers: Record<string, string>; body: unknown };
  read(event: Record<string, unknown>): StreamEvent;
}

/* eslint-disable @typescript-eslint/no-explicit-any -- provider JSON is untyped; every read is optional-chained */

function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  // Mistral's reasoning models send a list of parts; only the text parts are the reply.
  if (Array.isArray(content)) {
    return content.map((part: any) => (part?.type === 'text' && typeof part.text === 'string' ? part.text : '')).join('');
  }
  return '';
}

function openAICompatible(baseURL: string, extra: (input: ProviderRequest) => object): ProviderAdapter {
  return {
    request(input) {
      return {
        url: `${(input.baseURL ?? baseURL).replace(/\/$/, '')}/chat/completions`,
        headers: { Authorization: `Bearer ${input.apiKey || 'local'}` },
        body: { model: input.model, messages: input.messages, stream: true, ...extra(input) },
      };
    },
    read(event: any) {
      const choice = event.choices?.[0];
      const usage = event.usage ?? event.x_groq?.usage;
      return {
        text: textOf(choice?.delta?.content),
        inputTokens: usage?.prompt_tokens,
        outputTokens: usage?.completion_tokens,
        truncated: choice?.finish_reason === 'length',
        blocked: choice?.finish_reason === 'content_filter',
        failed: Boolean(event.error),
      };
    },
  };
}

const anthropic: ProviderAdapter = {
  request({ model, apiKey, messages, maxOutputTokens }) {
    return {
      url: 'https://api.anthropic.com/v1/messages',
      headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: {
        model,
        max_tokens: maxOutputTokens,
        output_config: { effort: 'low' },
        system: messages.find((m) => m.role === 'system')?.content || undefined,
        messages: messages.filter((m) => m.role !== 'system'),
        stream: true,
      },
    };
  },
  read(event: any) {
    switch (event.type) {
      case 'message_start':
        return { inputTokens: event.message?.usage?.input_tokens };
      case 'content_block_delta':
        return { text: event.delta?.type === 'text_delta' ? event.delta.text : undefined };
      case 'message_delta':
        return {
          outputTokens: event.usage?.output_tokens,
          truncated: event.delta?.stop_reason === 'max_tokens',
          blocked: event.delta?.stop_reason === 'refusal',
        };
      case 'error':
        return { failed: true };
      default:
        return {};
    }
  },
};

const google: ProviderAdapter = {
  request({ model, apiKey, messages, maxOutputTokens }) {
    const system = messages.find((m) => m.role === 'system')?.content;
    return {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      headers: { 'x-goog-api-key': apiKey },
      body: {
        ...(system ? { system_instruction: { parts: [{ text: system }] } } : {}),
        contents: messages
          .filter((m) => m.role !== 'system')
          .map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
        generationConfig: { maxOutputTokens, thinkingConfig: { thinkingLevel: 'low' } },
      },
    };
  },
  read(event: any) {
    const candidate = event.candidates?.[0];
    const usage = event.usageMetadata;
    const reason = candidate?.finishReason;
    return {
      text: (candidate?.content?.parts ?? [])
        .filter((part: any) => !part?.thought && typeof part?.text === 'string')
        .map((part: any) => part.text)
        .join(''),
      inputTokens: usage?.promptTokenCount,
      outputTokens: usage ? (usage.candidatesTokenCount ?? 0) + (usage.thoughtsTokenCount ?? 0) : undefined,
      truncated: reason === 'MAX_TOKENS',
      blocked: Boolean(event.promptFeedback?.blockReason) || ['SAFETY', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(reason),
      failed: Boolean(event.error),
    };
  },
};

/**
 * Where Cloudflare's models are. Either the Worker in hosting/cloudflare, which keeps its own
 * daily limit, or Cloudflare's API, which has the account in its address. Anything but a plain
 * account id is refused, so it cannot change the path.
 */
export function cloudflareBaseURL(): string | undefined {
  const worker = process.env.CLOUDFLARE_AI_URL?.trim();
  if (worker) return /^https:\/\/[a-z0-9.-]+\/ai\/v1$/i.test(worker) ? worker : undefined;
  const id = process.env.CLOUDFLARE_ACCOUNT_ID?.trim() ?? '';
  return /^[0-9a-f]{32}$/i.test(id) ? `https://api.cloudflare.com/client/v4/accounts/${id}/ai/v1` : undefined;
}

export const PROVIDER_ADAPTERS: Record<LLMProvider, ProviderAdapter> = {
  openai: openAICompatible('https://api.openai.com/v1', ({ maxOutputTokens }) => ({
    max_completion_tokens: maxOutputTokens,
    reasoning_effort: 'low',
    stream_options: { include_usage: true },
  })),
  groq: openAICompatible('https://api.groq.com/openai/v1', ({ model, maxOutputTokens }) => ({
    max_completion_tokens: maxOutputTokens,
    stream_options: { include_usage: true },
    // Only the GPT-OSS models accept these; other Groq models reject them.
    ...(model.startsWith('openai/gpt-oss') ? { reasoning_effort: 'low', include_reasoning: false } : {}),
  })),
  mistral: openAICompatible('https://api.mistral.ai/v1', ({ maxOutputTokens }) => ({ max_tokens: maxOutputTokens })),
  customOpenAI: openAICompatible('', ({ model, maxOutputTokens, plain, letThink, steady }) => (plain ? {} : { ...localChatOptions(maxOutputTokens, model, letThink), ...(steady ? { temperature: 0 } : {}) })),
  anthropic,
  google,
  cloudflare: {
    ...openAICompatible('', () => ({})),
    request: (input) =>
      openAICompatible(cloudflareBaseURL() ?? '', ({ maxOutputTokens, steady }) => ({
        max_completion_tokens: maxOutputTokens,
        stream_options: { include_usage: true },
        ...(steady ? { temperature: 0 } : {}),
        // Gemma 4 thinks first unless told not to, and that is paid for out of the free allowance.
        chat_template_kwargs: { enable_thinking: false },
      })).request(input),
  },
};

/* eslint-enable @typescript-eslint/no-explicit-any */

export interface UpstreamFailure {
  code: ChatErrorCode;
  message: string;
  status: number;
}

/**
 * Turns a provider's error response into a message a visitor can act on. The
 * provider's own text is used only to classify it and is never passed on: it can
 * contain account details or part of a key.
 */
export function describeUpstreamFailure(
  provider: LLMProvider,
  status: number,
  bodyText: string,
  usingOwnKey: boolean
): UpstreamFailure {
  const name = provider === 'customOpenAI' ? 'Your model server' : PROVIDER_LABELS[provider];
  const text = bodyText.toLowerCase();

  const modelProblem =
    /model_not_found|model_decommissioned|invalid_model|unknown model/.test(text) ||
    (/\bmodels?\b/.test(text) &&
      /not[ _]found|does not exist|decommissioned|deprecated|retired|no longer|shut ?down|not supported|do(es)? not have access/.test(text));
  if (status === 404 || ((status === 400 || status === 403 || status === 410 || status === 422) && modelProblem)) {
    return { code: 'model_unavailable', status: 409, message: `${name} no longer offers this model, or your account cannot use it.` };
  }
  if (status === 402 || /insufficient_quota|billing|credit balance|exceeded your current quota/.test(text)) {
    return {
      code: 'provider_billing',
      status: 402,
      message: usingOwnKey
        ? `${name} says this account has no credit or quota left. Check billing in your ${name} account.`
        : 'The free demo is unavailable right now. Try again later or use your own key.',
    };
  }
  if (status === 401 || status === 403 || /api[ _]key/.test(text)) {
    return {
      code: usingOwnKey ? 'invalid_key' : 'demo_unavailable',
      status: usingOwnKey ? 401 : 503,
      message: usingOwnKey
        ? `${name} did not accept this API key. Check it in Chat Setup.`
        : 'The free demo is unavailable right now. Try again later or use your own key.',
    };
  }
  if (status === 429) {
    return { code: 'provider_rate_limited', status: 429, message: `${name} is receiving too many requests. Wait a minute and try again.` };
  }
  if (status === 413) {
    return { code: 'too_large', status: 413, message: `This conversation is too long for ${name}. Clear it to start again.` };
  }
  return { code: 'provider_error', status: 502, message: `${name} could not answer. Try again in a moment.` };
}
