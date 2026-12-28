import { afterEach, describe, expect, it, vi } from 'vitest';
import { findModel, isRetiredModel, MODEL_CATALOG, RETIRED_MODELS, resolveModel, type HostedProvider } from '@/lib/models';
import { getDemoModel, getModelCatalog } from '@/lib/server/model-config';

afterEach(() => vi.unstubAllEnvs());
const hosted = Object.keys(RETIRED_MODELS) as HostedProvider[];

describe('model catalogue', () => {
  it.each(hosted)('%s: every model is priced and every retired id leads to a current one', (provider) => {
    expect(MODEL_CATALOG[provider].length).toBeGreaterThan(0);
    for (const model of MODEL_CATALOG[provider]) {
      expect(model.inputPerMillion).toBeGreaterThan(0);
      expect(model.outputPerMillion).toBeGreaterThan(0);
      expect(isRetiredModel(provider, model.id)).toBe(false);
    }
    for (const [old, next] of Object.entries(RETIRED_MODELS[provider])) {
      expect(findModel(provider, next), `${old} -> ${next}`).toBeDefined();
    }
  });
});

describe('resolveModel', () => {
  it('keeps a current model and says when it swapped an old one', () => {
    const current = MODEL_CATALOG.openai[1].id;
    expect(resolveModel('openai', current)).toEqual({ id: current });
    expect(resolveModel('groq', 'llama-3.3-70b-versatile')).toEqual({ id: 'openai/gpt-oss-120b', replaced: 'llama-3.3-70b-versatile' });
    expect(resolveModel('openai', 'made-up').replaced).toBe('made-up');
    expect(resolveModel('openai', null).replaced).toBeUndefined();
  });

  it('is not confused by object property names, and leaves local models alone', () => {
    expect(isRetiredModel('openai', 'constructor')).toBe(false);
    expect(resolveModel('customOpenAI', 'anything')).toEqual({ id: 'anything' });
  });
});

describe('EXTRA_MODELS', () => {
  it('adds models and ignores bad entries', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubEnv('EXTRA_MODELS', 'openai|new-model|1|2, groq|unpriced, nope|x|1|1, customOpenAI|x|1|1, openai|bad id|1|1');
    const catalog = getModelCatalog();
    expect(findModel('openai', 'new-model', catalog)).toMatchObject({ inputPerMillion: 1, outputPerMillion: 2 });
    expect(findModel('groq', 'unpriced', catalog)?.inputPerMillion).toBeUndefined();
    expect(catalog.openai).toHaveLength(MODEL_CATALOG.openai.length + 1);
    expect(catalog.customOpenAI).toHaveLength(MODEL_CATALOG.customOpenAI.length);
  });

  it('never uses an unpriced model for the demo', () => {
    vi.stubEnv('EXTRA_MODELS', 'groq|unpriced');
    vi.stubEnv('DEMO_MODEL', 'unpriced');
    expect(getDemoModel('groq')?.id).toBe(MODEL_CATALOG.groq[0].id);
  });
});
