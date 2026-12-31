/**
 * Single source of truth for every hosted model PsycheAgent can call.
 *
 * To add, retire, or re-price a model, edit this file only. The chat route,
 * the setup UI, saved-settings migration, and the demo spend limits all read
 * from here. Operators can also add models without a code change through the
 * EXTRA_MODELS environment variable (see `src/lib/server/model-config.ts`).
 *
 * Prices are USD per one million tokens at the provider's standard paid tier.
 * They are used to enforce the demo spending limits, so round up, never down.
 * Last checked against provider documentation: 2026-12-28.
 */

import type { LLMProvider } from '@/types/profile';

export type HostedProvider = Exclude<LLMProvider, 'customOpenAI'>;

export interface ModelInfo {
  id: string;
  label: string;
  inputPerMillion?: number;
  outputPerMillion?: number;
}

export type ModelCatalog = Record<LLMProvider, ModelInfo[]>;

export const PROVIDER_LABELS: Record<LLMProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  groq: 'Groq',
  mistral: 'Mistral',
  google: 'Google',
  cloudflare: 'Cloudflare',
  customOpenAI: 'Local / Custom',
};

/** The first model listed for each provider is that provider's default. */
export const MODEL_CATALOG: ModelCatalog = {
  openai: [
    { id: 'gpt-6-luna', label: 'GPT-6 Luna (low cost)', inputPerMillion: 0.1, outputPerMillion: 0.5 },
    { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra', inputPerMillion: 1, outputPerMillion: 5 },
    { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol', inputPerMillion: 2, outputPerMillion: 10 },
  ],
  anthropic: [
    { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (low cost)', inputPerMillion: 0.1, outputPerMillion: 0.5 },
    { id: 'claude-sonnet-5-6', label: 'Claude Sonnet 5.6', inputPerMillion: 2, outputPerMillion: 10 },
    { id: 'claude-opus-5-6', label: 'Claude Opus 5.6', inputPerMillion: 4, outputPerMillion: 20 },
  ],
  groq: [
    { id: 'openai/gpt-oss-120b', label: 'GPT-OSS 120B', inputPerMillion: 0.33, outputPerMillion: 0.71 },
    { id: 'openai/gpt-oss-20b', label: 'GPT-OSS 20B (fast)', inputPerMillion: 0.17, outputPerMillion: 0.36 },
  ],
  mistral: [
    { id: 'mistral-small-latest', label: 'Mistral Small (low cost)', inputPerMillion: 0.15, outputPerMillion: 0.6 },
    { id: 'mistral-large-latest', label: 'Mistral Large', inputPerMillion: 0.7, outputPerMillion: 2.1 },
  ],
  google: [
    { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (low cost)', inputPerMillion: 0.3, outputPerMillion: 2.5 },
    // Priced at the rate that applies from 2027-01-01.
    { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash', inputPerMillion: 1.5, outputPerMillion: 7.5 },
  ],
  // Only for a free demo on the operator's own account. 10,000 neurons a day are free, about $0.11 at these prices.
  cloudflare: [
    { id: '@cf/google/gemma-4-26b-a4b-it', label: 'Gemma 4 26B', inputPerMillion: 0.1, outputPerMillion: 0.3 },
  ],
  // Local servers name their own models, so this list is intentionally empty.
  customOpenAI: [],
};

/**
 * Models earlier versions of PsycheAgent offered that providers have since shut
 * down (or scheduled for shutdown), mapped to the closest current model.
 */
export const RETIRED_MODELS: Record<HostedProvider, Record<string, string>> = {
  openai: {
    'gpt-4.1': 'gpt-6.1-terra',
    'gpt-4.1-mini': 'gpt-6-luna',
    'gpt-4o': 'gpt-6.1-terra',
    'gpt-4o-mini': 'gpt-6-luna',
    'o4-mini': 'gpt-6-luna',
  },
  anthropic: {
    'claude-opus-4-20250514': 'claude-opus-5-6',
    'claude-sonnet-4-20250514': 'claude-sonnet-5-6',
    'claude-haiku-4-20250414': 'claude-haiku-5-5',
  },
  groq: {
    'llama-3.3-70b-versatile': 'openai/gpt-oss-120b',
    'llama-3.1-8b-instant': 'openai/gpt-oss-20b',
    'mixtral-8x7b-32768': 'openai/gpt-oss-120b',
  },
  mistral: {},
  cloudflare: {},
  google: {
    'gemini-2.0-flash': 'gemini-3.5-flash-lite',
    'gemini-1.5-pro': 'gemini-3.8-flash',
    'gemini-1.5-flash': 'gemini-3.5-flash-lite',
  },
};

export function getDefaultModel(provider: LLMProvider, catalog: ModelCatalog = MODEL_CATALOG): string {
  return catalog[provider]?.[0]?.id ?? '';
}

export function findModel(
  provider: LLMProvider,
  id: string,
  catalog: ModelCatalog = MODEL_CATALOG
): ModelInfo | undefined {
  return catalog[provider]?.find((model) => model.id === id);
}

export function isRetiredModel(provider: LLMProvider, id: string): boolean {
  return provider !== 'customOpenAI' && Object.hasOwn(RETIRED_MODELS[provider], id);
}

export interface ResolvedModel {
  id: string;
  /** The requested id, when it was swapped for a different model. */
  replaced?: string;
}

/**
 * Turns a saved or requested model id into one that can be called now. Retired
 * ids map to their replacement; unknown ids fall back to the provider default.
 */
export function resolveModel(
  provider: LLMProvider,
  requested: string | undefined | null,
  catalog: ModelCatalog = MODEL_CATALOG
): ResolvedModel {
  const id = requested?.trim() ?? '';
  if (provider === 'customOpenAI') return { id };
  if (id && findModel(provider, id, catalog)) return { id };

  const replacement = isRetiredModel(provider, id) ? RETIRED_MODELS[provider][id] : undefined;
  const next =
    replacement && findModel(provider, replacement, catalog)
      ? replacement
      : getDefaultModel(provider, catalog);
  return id ? { id: next, replaced: id } : { id: next };
}
