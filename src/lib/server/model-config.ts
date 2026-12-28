import { MODEL_CATALOG, type ModelCatalog, type ModelInfo } from '@/lib/models';
import { VALID_PROVIDERS } from '@/lib/server/chat-policy';
import type { LLMProvider } from '@/types/profile';

const MODEL_ID = /^[A-Za-z0-9][A-Za-z0-9._:/-]{0,119}$/;

/**
 * The built-in catalogue plus EXTRA_MODELS, so an operator can offer a newly
 * released model without waiting for a code change.
 *
 * Format: comma-separated `provider|model-id|input-price|output-price`, prices
 * in USD per million tokens. Prices are optional, but a model without them can
 * only be used with a visitor's own key, never the shared demo key.
 */
export function getModelCatalog(): ModelCatalog {
  const raw = process.env.EXTRA_MODELS?.trim();
  if (!raw) return MODEL_CATALOG;

  const catalog = Object.fromEntries(
    Object.entries(MODEL_CATALOG).map(([provider, models]) => [provider, [...models]])
  ) as ModelCatalog;

  for (const entry of raw.split(',')) {
    const [providerRaw, id, input, output] = entry.split('|').map((part) => part.trim());
    const provider = VALID_PROVIDERS.find((p) => p.toLowerCase() === providerRaw?.toLowerCase());
    if (!provider || provider === 'customOpenAI' || !id || !MODEL_ID.test(id)) {
      console.warn('[psyche-agent] ignoring an invalid EXTRA_MODELS entry');
      continue;
    }
    const info: ModelInfo = { id, label: id };
    const prices = [Number(input || NaN), Number(output || NaN)];
    if (prices.every((p) => Number.isFinite(p) && p >= 0)) {
      [info.inputPerMillion, info.outputPerMillion] = prices;
    }
    const existing = catalog[provider].findIndex((m) => m.id === id);
    if (existing >= 0) catalog[provider][existing] = { ...catalog[provider][existing], ...info, label: catalog[provider][existing].label };
    else catalog[provider].push(info);
  }
  return catalog;
}

const DEMO_PROVIDER_ORDER: LLMProvider[] = ['groq', 'openai', 'anthropic', 'mistral', 'google'];

/** Model the shared demo key uses for a provider: DEMO_MODEL if it is priced, else the first priced model. */
export function getDemoModel(provider: LLMProvider, catalog = getModelCatalog()): ModelInfo | undefined {
  const priced = catalog[provider].filter(
    (m) => m.inputPerMillion !== undefined && m.outputPerMillion !== undefined
  );
  const wanted = process.env.DEMO_MODEL?.trim();
  return priced.find((m) => m.id === wanted) ?? priced[0];
}

export function getDemoProviderOrder(): LLMProvider[] {
  return DEMO_PROVIDER_ORDER;
}
