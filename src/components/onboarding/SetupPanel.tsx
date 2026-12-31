'use client';

import { useState } from 'react';
import { ExternalLink, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { LLMProvider, LM_STUDIO_DEFAULT_BASE_URL } from '@/types/profile';
import { probeCustomEndpoint } from '@/lib/llm';
import type { LocalModel } from '@/lib/local-models';

interface ProviderInfo {
  name: string;
  description: string;
  costNote: string;
  keyPlaceholder: string;
  keyUrl: string;
  keyUrlLabel: string;
  privacyUrl: string;
  local?: boolean;
}

const PROVIDER_INFO: Record<LLMProvider, ProviderInfo> = {
  openai: {
    name: 'OpenAI',
    description: 'GPT-6 models, from low cost to high capability.',
    costNote: 'Pay as you go. The low-cost model is a good start.',
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyUrlLabel: 'platform.openai.com/api-keys',
    privacyUrl: 'https://openai.com/policies/row-privacy-policy/',
  },
  anthropic: {
    name: 'Anthropic',
    description: 'Claude Haiku, Sonnet, and Opus. Good at nuanced prompts.',
    costNote: 'Pay as you go. Haiku is the low-cost model.',
    keyPlaceholder: 'sk-ant-...',
    keyUrl: 'https://platform.claude.com/keys/api-keys',
    keyUrlLabel: 'platform.claude.com/keys/api-keys',
    privacyUrl: 'https://www.anthropic.com/legal/privacy',
  },
  groq: {
    name: 'Groq',
    description: 'Open-weight GPT-OSS models on fast hardware.',
    costNote: 'Has a free plan with daily limits.',
    keyPlaceholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
    keyUrlLabel: 'console.groq.com/keys',
    privacyUrl: 'https://groq.com/privacy-policy/',
  },
  mistral: {
    name: 'Mistral',
    description: 'European models with strong multilingual support.',
    costNote: 'Pay as you go. Mistral Small is the low-cost model.',
    keyPlaceholder: '...',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyUrlLabel: 'console.mistral.ai/api-keys',
    privacyUrl: 'https://legal.mistral.ai/terms/privacy-policy',
  },
  google: {
    name: 'Google',
    description: 'Gemini Flash models with large context windows.',
    costNote: 'Has a free tier. Google may use free-tier content to improve its products.',
    keyPlaceholder: 'AIza...',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    keyUrlLabel: 'aistudio.google.com/app/apikey',
    privacyUrl: 'https://policies.google.com/privacy',
  },
  // Never offered as a choice: it only works through the operator's own account.
  cloudflare: {
    name: 'Cloudflare',
    description: 'An open Gemma model, run by Cloudflare.',
    costNote: 'Only available through the free demo.',
    keyPlaceholder: '',
    keyUrl: 'https://developers.cloudflare.com/workers-ai/',
    keyUrlLabel: 'developers.cloudflare.com/workers-ai',
    privacyUrl: 'https://developers.cloudflare.com/workers-ai/platform/data-usage/',
  },
  customOpenAI: {
    name: 'Local / Custom',
    description: 'A model on your own computer, through LM Studio, Ollama, or any OpenAI-compatible server.',
    costNote: 'Free. Your messages stay on your computer.',
    keyPlaceholder: '(usually leave blank for local servers)',
    keyUrl: 'https://lmstudio.ai/docs/developer/core/server',
    keyUrlLabel: 'LM Studio setup guide',
    privacyUrl: '/legal/privacy',
    local: true,
  },
};

const PROVIDER_ORDER: LLMProvider[] = ['customOpenAI', 'openai', 'anthropic', 'groq', 'mistral', 'google'];

interface SetupPanelProps {
  selectedProvider: LLMProvider;
  onProviderChange: (provider: LLMProvider) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
  baseURL?: string;
  onBaseURLChange?: (url: string) => void;
  onCustomModelsDiscovered?: (models: LocalModel[], best?: string) => void;
  /** The browser contacts the local server itself, because this copy of PsycheAgent is hosted. */
  direct?: boolean;
}

export default function SetupPanel({
  selectedProvider,
  onProviderChange,
  apiKey,
  onApiKeyChange,
  baseURL,
  onBaseURLChange,
  onCustomModelsDiscovered,
  direct = false,
}: SetupPanelProps) {
  const info = PROVIDER_INFO[selectedProvider];
  const isLocal = selectedProvider === 'customOpenAI';
  const effectiveBaseURL = baseURL ?? LM_STUDIO_DEFAULT_BASE_URL;
  const [probing, setProbing] = useState(false);
  const [probeResult, setProbeResult] = useState<{ ok: boolean; message: string } | null>(null);

  async function handleProbe() {
    setProbing(true);
    setProbeResult(null);
    try {
      const result = await probeCustomEndpoint(effectiveBaseURL, apiKey, direct);
      if (result.ok) {
        setProbeResult({
          ok: true,
          message: result.models?.length
            ? `Connected. Found ${result.models.length} model${result.models.length === 1 ? '' : 's'}.`
            : 'Connected. No models reported — enter a model id manually.',
        });
        if (result.models?.length && onCustomModelsDiscovered) {
          onCustomModelsDiscovered(result.models, result.best);
        }
      } else {
        setProbeResult({
          ok: false,
          message: direct && result.error ? result.error : `Could not connect${result.error ? ` (${result.error})` : ''}. Check that your local server is running.`,
        });
      }
    } finally {
      setProbing(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Step 1 — Choose a provider
        </div>
        <div className="flex flex-wrap gap-2">
          {PROVIDER_ORDER.map((p) => (
            <button
              key={p}
              type="button"
              aria-pressed={selectedProvider === p}
              onClick={() => onProviderChange(p)}
              className={`rounded-xl px-3 py-2 text-sm font-medium transition-colors ${
                selectedProvider === p
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-background text-foreground hover:bg-muted'
              }`}
            >
              {PROVIDER_INFO[p].name}
            </button>
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{info.description}</p>
        <p className="mt-1 text-xs text-muted-foreground">{info.costNote}</p>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Step 2 — {isLocal ? 'Point at your local server' : 'Get your API key'}
        </div>
        <a
          href={info.keyUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground transition-colors hover:bg-muted"
        >
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          {info.keyUrlLabel}
        </a>
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          {isLocal
            ? 'In LM Studio: load a model, open the Local Server tab, and click Start Server. Then paste the base URL below.'
            : 'Create a free account if needed, then copy your API key from that page.'}
        </p>
      </div>

      {isLocal && (
        <div>
          <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Step 2a — Base URL
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              aria-label="Base URL"
              value={effectiveBaseURL}
              onChange={(e) => onBaseURLChange?.(e.target.value)}
              placeholder={LM_STUDIO_DEFAULT_BASE_URL}
              spellCheck={false}
              autoComplete="off"
              className="min-w-0 flex-1 basis-56 rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="button"
              onClick={handleProbe}
              disabled={probing || !effectiveBaseURL.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-sm font-medium text-foreground transition-colors hover:bg-muted disabled:opacity-50"
            >
              {probing ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
              Test connection
            </button>
          </div>
          {probeResult ? (
            <div
              role="status"
              className={`mt-2 flex items-start gap-1.5 text-xs ${
                probeResult.ok ? 'text-emerald-800 dark:text-emerald-300' : 'text-destructive'
              }`}
            >
              {probeResult.ok ? <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" /> : <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />}
              {probeResult.message}
            </div>
          ) : (
            <p className="mt-2 text-xs text-muted-foreground">
              Default is <code className="rounded bg-muted px-1 py-0.5">{LM_STUDIO_DEFAULT_BASE_URL}</code> for LM Studio.
              For Ollama use <code className="rounded bg-muted px-1 py-0.5">http://localhost:11434/v1</code>.
            </p>
          )}
        </div>
      )}

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Step 3 — {isLocal ? 'API key (optional)' : 'Paste your key'}
        </div>
        <input
          type="password"
          aria-label={`${info.name} API key`}
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder={info.keyPlaceholder}
          autoComplete="off"
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          {isLocal
            ? 'Most local servers do not require an API key. Leave this blank unless yours does.'
            : `Your key is saved in this browser. It is sent through this site’s server to ${info.name} with each message, and is not stored or logged there. Use a key with a spending limit, and remove it on a shared computer.`}
        </p>
      </div>

      {apiKey.trim() || (isLocal && probeResult?.ok) ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300">
          {isLocal ? 'Local server ready. Select a model above and start chatting.' : 'Key saved. Select a model above and start chatting.'}
        </div>
      ) : null}

      {isLocal ? (
        <div className="rounded-xl border border-border bg-background/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
          <strong className="text-foreground">Where your messages go.</strong>{' '}
          {direct
            ? 'From this browser straight to the server address you set. They do not pass through this site. Your local server must allow requests from this website (its CORS setting), and your browser may ask for permission.'
            : 'Through this copy of PsycheAgent to the server address you set.'}
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-background/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
          <strong className="text-foreground">Where your messages go.</strong> Anything you
          send while {info.name} is selected is transmitted to {info.name} via this app&apos;s
          proxy. That includes the persona and any profile details in it. They handle it under their own privacy policy:{' '}
          <a
            href={info.privacyUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="underline hover:text-foreground"
          >
            {info.name} privacy policy
          </a>
          . We do not log message content. See our{' '}
          <a href="/legal/privacy" className="underline hover:text-foreground">privacy page</a> for
          the full data flow.
        </div>
      )}
    </div>
  );
}
