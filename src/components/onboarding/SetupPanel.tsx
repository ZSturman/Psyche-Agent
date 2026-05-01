'use client';

import { ExternalLink } from 'lucide-react';
import { LLMProvider } from '@/types/profile';

interface ProviderInfo {
  name: string;
  description: string;
  costNote: string;
  keyPlaceholder: string;
  keyUrl: string;
  keyUrlLabel: string;
  envVar: string;
  privacyUrl: string;
}

const PROVIDER_INFO: Record<LLMProvider, ProviderInfo> = {
  openai: {
    name: 'OpenAI',
    description: 'GPT-4o and GPT-4.1 — most widely used, strong all-around performance.',
    costNote: 'Pay-as-you-go. GPT-4o-mini is very affordable.',
    keyPlaceholder: 'sk-...',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyUrlLabel: 'platform.openai.com/api-keys',
    envVar: 'OPENAI_API_KEY',
    privacyUrl: 'https://openai.com/policies/row-privacy-policy/',
  },
  anthropic: {
    name: 'Anthropic',
    description: 'Claude Sonnet and Haiku — excellent reasoning and follow-through on nuanced prompts.',
    costNote: 'Pay-as-you-go. Claude Haiku is fast and low-cost.',
    keyPlaceholder: 'sk-ant-...',
    keyUrl: 'https://console.anthropic.com/settings/keys',
    keyUrlLabel: 'console.anthropic.com/settings/keys',
    envVar: 'ANTHROPIC_API_KEY',
    privacyUrl: 'https://www.anthropic.com/legal/privacy',
  },
  groq: {
    name: 'Groq',
    description: 'Llama and Mixtral models running on dedicated hardware — blazing fast, generous free tier.',
    costNote: 'Free tier available. No credit card required to start.',
    keyPlaceholder: 'gsk_...',
    keyUrl: 'https://console.groq.com/keys',
    keyUrlLabel: 'console.groq.com/keys',
    envVar: 'GROQ_API_KEY',
    privacyUrl: 'https://groq.com/privacy-policy/',
  },
  mistral: {
    name: 'Mistral',
    description: 'Efficient European models — good balance of cost and quality, strong multilingual support.',
    costNote: 'Pay-as-you-go. Mistral Small is very cost-effective.',
    keyPlaceholder: '...',
    keyUrl: 'https://console.mistral.ai/api-keys',
    keyUrlLabel: 'console.mistral.ai/api-keys',
    envVar: 'MISTRAL_API_KEY',
    privacyUrl: 'https://mistral.ai/terms/#privacy-policy',
  },
  google: {
    name: 'Google',
    description: 'Gemini 2.0 Flash and 1.5 Pro — large context windows, strong multimodal capabilities.',
    costNote: 'Free tier via AI Studio. No billing required to start.',
    keyPlaceholder: 'AIza...',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    keyUrlLabel: 'aistudio.google.com/app/apikey',
    envVar: 'GOOGLE_API_KEY',
    privacyUrl: 'https://policies.google.com/privacy',
  },
};

const PROVIDER_ORDER: LLMProvider[] = ['openai', 'anthropic', 'groq', 'mistral', 'google'];

interface SetupPanelProps {
  selectedProvider: LLMProvider;
  onProviderChange: (provider: LLMProvider) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
}

export default function SetupPanel({
  selectedProvider,
  onProviderChange,
  apiKey,
  onApiKeyChange,
}: SetupPanelProps) {
  const info = PROVIDER_INFO[selectedProvider];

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
          Step 2 — Get your API key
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
          Create a free account if needed, then copy your API key from that page.
        </p>
      </div>

      <div>
        <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          Step 3 — Paste your key
        </div>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => onApiKeyChange(e.target.value)}
          placeholder={info.keyPlaceholder}
          autoComplete="off"
          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 font-mono text-sm focus:border-primary focus:outline-none"
        />
        <p className="mt-2 text-xs text-muted-foreground">
          Your key is stored only in this browser — it is never sent anywhere except directly to {info.name}.
          For server-side use, set <code className="rounded bg-muted px-1 py-0.5">{info.envVar}</code> in your environment.
        </p>
      </div>

      {apiKey.trim() ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-400">
          Key saved. Select a model above and start chatting.
        </div>
      ) : null}

      <div className="rounded-xl border border-border bg-background/40 px-4 py-3 text-xs leading-5 text-muted-foreground">
        <strong className="text-foreground">Where your messages go.</strong> Anything you
        send while {info.name} is selected is transmitted to {info.name} via this app&apos;s
        proxy. They handle it under their own privacy policy:{' '}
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
    </div>
  );
}
