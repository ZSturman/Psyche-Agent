'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Settings,
  X,
} from 'lucide-react';
import {
  ALL_MODELS_BY_PROVIDER,
  ChatMessage,
  LLMCredentialMode,
  LLMProvider,
  LLMRuntimeConfig,
  LM_STUDIO_DEFAULT_BASE_URL,
  ResponseStyle,
  UserProfile,
} from '@/types/profile';
import {
  clearChatSession,
  downloadText,
  exportAgentBundleJSON,
  exportProfileJSON,
  generateId,
  loadActiveChatTarget,
  loadChatSession,
  loadLLMConfig,
  loadPersona,
  loadProfile,
  saveActiveChatTarget,
  saveChatSession,
  saveLLMConfig,
} from '@/lib/storage';
import { fetchLLMRuntimeConfig, formatMessages, streamChat } from '@/lib/llm';
import { getChatTargets, pickRandomPremadeTargetId } from '@/lib/chat-targets';
import { track } from '@/lib/analytics';
import PersonaCarousel from '@/components/chat/PersonaCarousel';
import SetupPanel from '@/components/onboarding/SetupPanel';

const FALLBACK_RUNTIME_CONFIG: LLMRuntimeConfig = {
  availability: { openai: false, anthropic: false, groq: false, mistral: false, google: false, customOpenAI: false },
  defaultProvider: 'openai',
  defaultModel: 'gpt-4.1-mini',
  credentialMode: 'user',
};

const PROVIDER_LABELS: Record<LLMProvider, string> = {
  openai: 'OpenAI',
  anthropic: 'Anthropic',
  groq: 'Groq',
  mistral: 'Mistral',
  google: 'Google',
  customOpenAI: 'Local / Custom',
};

function getDefaultModel(provider: LLMProvider): string {
  if (provider === 'customOpenAI') return '';
  const models = ALL_MODELS_BY_PROVIDER[provider];
  return models[0]?.id ?? '';
}

export default function ChatExperience() {
  const [profile] = useState<UserProfile | null>(() => loadProfile());
  const [savedPersona] = useState(() => loadPersona());
  const initialTargets = getChatTargets(profile, savedPersona);
  const initialTargetId = (() => {
    const saved = loadActiveChatTarget();
    if (saved && initialTargets.some((t) => t.targetId === saved)) return saved;
    return pickRandomPremadeTargetId();
  })();

  const [targets] = useState(() => initialTargets);
  const [runtimeConfig, setRuntimeConfig] = useState<LLMRuntimeConfig>(FALLBACK_RUNTIME_CONFIG);
  const [activeTargetId, setActiveTargetId] = useState(initialTargetId);
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatSession(initialTargetId));
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isHydrated, setIsHydrated] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [savedConfig] = useState(() => loadLLMConfig());
  const [provider, setProvider] = useState<LLMProvider>(() => savedConfig?.provider ?? 'openai');
  const [model, setModel] = useState(() => savedConfig?.model ?? getDefaultModel(savedConfig?.provider ?? 'openai'));
  const [credentialMode, setCredentialMode] = useState<LLMCredentialMode>(() => savedConfig?.credentialMode ?? 'app');
  const [apiKey, setApiKey] = useState(() => savedConfig?.apiKey ?? '');
  const [baseURL, setBaseURL] = useState<string>(() => savedConfig?.baseURL ?? LM_STUDIO_DEFAULT_BASE_URL);
  const [responseStyle, setResponseStyle] = useState<ResponseStyle>(() => savedConfig?.responseStyle ?? 'concise');
  const [debateMode, setDebateMode] = useState<boolean>(() => savedConfig?.debateMode ?? false);
  const [discoveredModels, setDiscoveredModels] = useState<string[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const byokTrackedRef = useRef(false);

  const activeTarget = targets.find((t) => t.targetId === activeTargetId) ?? targets[0];
  const appHostedAvailable = Object.values(runtimeConfig.availability).some(Boolean);
  const providerIsAppHosted = runtimeConfig.availability[provider];
  const models = ALL_MODELS_BY_PROVIDER[provider];
  const suggestions = activeTarget?.starterPrompts ?? [];

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsHydrated(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  useEffect(() => {
    let cancelled = false;
    fetchLLMRuntimeConfig()
      .then((config) => {
        if (cancelled) return;
        setRuntimeConfig(config);
        const fallbackProvider = config.defaultProvider ?? 'openai';
        const savedProvider = savedConfig?.provider;
        const nextProvider: LLMProvider =
          savedProvider &&
          (savedProvider === 'customOpenAI' ||
            savedConfig?.credentialMode === 'user' ||
            config.availability[savedProvider])
            ? savedProvider
            : fallbackProvider;
        const nextMode: LLMCredentialMode =
          nextProvider === 'customOpenAI'
            ? 'user'
            : (savedConfig?.credentialMode ?? config.credentialMode);
        setCredentialMode(nextMode);
        setProvider(nextProvider);
        setModel(
          savedConfig?.provider === nextProvider && savedConfig.model
            ? savedConfig.model
            : ((nextProvider === config.defaultProvider && config.defaultModel) || getDefaultModel(nextProvider))
        );
      })
      .catch(() => {
        if (!cancelled) {
          setRuntimeConfig(FALLBACK_RUNTIME_CONFIG);
          setCredentialMode(savedConfig?.credentialMode ?? 'user');
        }
      });
    return () => { cancelled = true; };
  }, [savedConfig]);

  useEffect(() => { saveActiveChatTarget(activeTargetId); }, [activeTargetId]);

  useEffect(() => {
    saveLLMConfig({
      provider,
      model,
      credentialMode,
      apiKey: credentialMode === 'user' ? apiKey : undefined,
      baseURL: provider === 'customOpenAI' ? baseURL : undefined,
      responseStyle,
      debateMode,
    });
    // Fire once per session when the user first lands in BYOK mode with a key
    // present. The ref dedupes against keystroke-by-keystroke updates.
    if (
      credentialMode === 'user' &&
      apiKey.trim().length > 0 &&
      !byokTrackedRef.current
    ) {
      byokTrackedRef.current = true;
      track('byok_configured', { provider });
    }
  }, [apiKey, baseURL, credentialMode, model, provider, responseStyle, debateMode]);

  function handleProviderChange(next: LLMProvider) {
    setProvider(next);
    setModel(getDefaultModel(next));
    // customOpenAI is always user-credentialed.
    if (next === 'customOpenAI') setCredentialMode('user');
  }

  function handleTargetSelect(targetId: string) {
    if (targetId === activeTargetId) return;
    setActiveTargetId(targetId);
    setMessages(loadChatSession(targetId));
    setStreamingContent('');
    setError(null);
  }

  function handleSuggestionClick(text: string) {
    setInput(text);
    textareaRef.current?.focus();
  }

  async function handleSend() {
    if (!input.trim() || isStreaming || !activeTarget) return;

    if (credentialMode === 'user' && provider !== 'customOpenAI' && !apiKey.trim()) {
      setError('Add your API key in Chat Setup to start chatting.');
      setShowSettings(true);
      return;
    }

    if (provider === 'customOpenAI' && !baseURL.trim()) {
      setError('Set the base URL for your local server in Chat Setup.');
      setShowSettings(true);
      return;
    }

    if (provider === 'customOpenAI' && !model.trim()) {
      setError('Enter a model id in Chat Setup (or click “Test connection” to discover one).');
      setShowSettings(true);
      return;
    }

    if (credentialMode === 'app' && !providerIsAppHosted) {
      setError('This provider is not configured on the server. Switch to "Your key" or choose a different provider.');
      setShowSettings(true);
      return;
    }

    const userMessage: ChatMessage = {
      id: generateId(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date().toISOString(),
    };

    const updatedMessages = [...messages, userMessage];
    setMessages(updatedMessages);
    saveChatSession(activeTarget.targetId, updatedMessages);
    if (messages.length === 0) {
      track('chat_started', { provider, credentialMode });
    }
    setInput('');
    setError(null);
    setIsStreaming(true);
    setStreamingContent('');

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    const controller = new AbortController();
    abortRef.current = controller;
    const llmMessages = formatMessages(activeTarget.persona.systemPrompt, updatedMessages);
    let fullContent = '';

    try {
      await streamChat(
        provider,
        model,
        credentialMode === 'user' ? apiKey.trim() : undefined,
        llmMessages,
        {
          onToken: (token) => { fullContent += token; setStreamingContent(fullContent); },
          onDone: () => {
            const assistantMessage: ChatMessage = {
              id: generateId(),
              role: 'assistant',
              content: fullContent,
              timestamp: new Date().toISOString(),
            };
            const finalMessages = [...updatedMessages, assistantMessage];
            setMessages(finalMessages);
            saveChatSession(activeTarget.targetId, finalMessages);
            setStreamingContent('');
            setIsStreaming(false);
          },
          onError: (err) => { setError(err.message); setIsStreaming(false); setStreamingContent(''); },
        },
        controller.signal,
        {
          baseURL: provider === 'customOpenAI' ? baseURL.trim() : undefined,
          responseStyle,
          debateMode,
        }
      );
    } catch (caught) {
      if (caught instanceof Error && caught.name !== 'AbortError') setError(caught.message);
      setIsStreaming(false);
      setStreamingContent('');
    }
  }

  function handleStop() {
    abortRef.current?.abort();
    if (streamingContent && activeTarget) {
      const msg: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: streamingContent,
        timestamp: new Date().toISOString(),
      };
      const final = [...messages, msg];
      setMessages(final);
      saveChatSession(activeTarget.targetId, final);
    }
    setIsStreaming(false);
    setStreamingContent('');
  }

  function handleClear() {
    if (!activeTarget) return;
    setMessages([]);
    clearChatSession(activeTarget.targetId);
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend(); }
  }

  // ── Skeleton ──────────────────────────────────────────────────────────────
  if (!isHydrated) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="flex flex-col items-center gap-6">
          <div className="h-5 w-32 rounded-lg bg-muted" />
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="flex items-center gap-4 py-4">
            <div className="h-36 w-40 rounded-2xl bg-muted opacity-40" />
            <div className="h-44 w-56 rounded-2xl bg-muted" />
            <div className="h-36 w-40 rounded-2xl bg-muted opacity-40" />
          </div>
          <div className="h-12 w-full max-w-xl rounded-2xl bg-muted" />
        </div>
      </div>
    );
  }

  const hasMessages = messages.length > 0 || isStreaming;

  // ── Settings panel (shared between both layouts) ────────────────────────
  const settingsPanel = showSettings ? (
    <div className="border-t border-border bg-muted/40 px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Chat Setup</h2>
          <button
            onClick={() => setShowSettings(false)}
            className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* ── Behavior section ─────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <div className="mb-3 flex items-baseline justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Conversation behavior
            </h3>
            <span className="text-[10px] text-muted-foreground/70">how the persona talks back</span>
          </div>

          <div className="mb-4">
            <div className="mb-1.5 text-xs font-medium text-foreground">Reply length</div>
            <div className="inline-flex rounded-xl border border-border bg-background p-0.5">
              {(['concise', 'balanced', 'verbose'] as ResponseStyle[]).map((opt) => (
                <button
                  key={opt}
                  onClick={() => setResponseStyle(opt)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                    responseStyle === opt
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-muted-foreground">
              {responseStyle === 'concise'
                ? 'Short, focused answers. The default.'
                : responseStyle === 'balanced'
                  ? 'Adapts length to the topic.'
                  : 'Thorough, multi-layered explanations.'}
            </p>
          </div>

          <label className="flex cursor-pointer items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={debateMode}
              onClick={() => setDebateMode((v) => !v)}
              className={`mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                debateMode ? 'bg-primary' : 'bg-muted-foreground/30'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                  debateMode ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
            <div className="min-w-0">
              <div className="text-xs font-medium text-foreground">Debate me</div>
              <p className="text-[11px] text-muted-foreground">
                Persona challenges your reasoning, surfaces hidden assumptions, and asks
                clarifying questions. Off by default.
              </p>
            </div>
          </label>
        </section>

        {/* ── Model section ────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Model &amp; credentials
          </h3>

          <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Credentials
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setCredentialMode('app')}
                disabled={!appHostedAvailable}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition-colors disabled:opacity-40 ${
                  credentialMode === 'app'
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                App key
              </button>
              <button
                onClick={() => setCredentialMode('user')}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
                  credentialMode === 'user'
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                Your key
              </button>
            </div>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Provider
            </label>
            <select
              value={provider}
              onChange={(e) => handleProviderChange(e.target.value as LLMProvider)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              {(Object.keys(PROVIDER_LABELS) as LLMProvider[]).map((p) => (
                <option
                  key={p}
                  value={p}
                  disabled={credentialMode === 'app' && !runtimeConfig.availability[p]}
                >
                  {PROVIDER_LABELS[p]}
                  {credentialMode === 'app' && !runtimeConfig.availability[p] ? ' (no server key)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Model
            </label>
            {provider === 'customOpenAI' ? (
              <>
                <input
                  type="text"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  list="custom-models-list"
                  placeholder="e.g. llama-3.1-8b-instruct"
                  spellCheck={false}
                  autoComplete="off"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:border-primary focus:outline-none"
                />
                {discoveredModels.length > 0 ? (
                  <datalist id="custom-models-list">
                    {discoveredModels.map((id) => (
                      <option key={id} value={id} />
                    ))}
                  </datalist>
                ) : null}
              </>
            ) : (
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                {models.map((m) => (
                  <option key={m.id} value={m.id}>{m.label}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        {credentialMode === 'user' || provider === 'customOpenAI' ? (
          <SetupPanel
            selectedProvider={provider}
            onProviderChange={handleProviderChange}
            apiKey={apiKey}
            onApiKeyChange={setApiKey}
            baseURL={baseURL}
            onBaseURLChange={setBaseURL}
            onCustomModelsDiscovered={(ids) => {
              setDiscoveredModels(ids);
              if (ids.length > 0 && (!model.trim() || !ids.includes(model))) {
                setModel(ids[0]);
              }
            }}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {appHostedAvailable
              ? `Using the app-hosted key for ${PROVIDER_LABELS[provider]}. No personal key required.`
              : 'No server keys are configured. Switch to "Your key" to add your own API key.'}
          </p>
        )}
        </section>
      </div>
    </div>
  ) : null;

  // ── Welcome layout (no messages yet) ────────────────────────────────────
  if (!hasMessages) {
    return (
      <div className="flex flex-1 flex-col">
        {/* Settings panel slides in from top when toggled */}
        {showSettings ? (
          <div className="border-b border-border">
            {settingsPanel}
          </div>
        ) : null}

        {/* Centered content */}
        <div className="flex flex-1 flex-col items-center justify-center px-4 pb-8">
          <div className="flex w-full max-w-2xl flex-col items-center">
            {/* Eyebrow */}
            <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/70">
              You&rsquo;re talking to
            </p>

            {/* Persona heading */}
            <h1 className="text-2xl font-semibold text-foreground sm:text-3xl">
              {activeTarget?.label}
            </h1>
            {activeTarget?.subtitle ? (
              <p className="mt-1 text-xs italic text-muted-foreground">{activeTarget.subtitle}</p>
            ) : null}
            <p className="mt-1.5 text-sm text-muted-foreground">
              {activeTarget?.summaryTag}
            </p>
            {activeTarget?.disclaimer ? (
              <p className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground/60">
                {activeTarget.disclaimer}
              </p>
            ) : null}

            {/* Persona carousel — the focal point */}
            <div className="mt-6 w-full">
              <p className="mb-1 text-center text-[11px] text-muted-foreground/70">
                ← Swipe or use arrow keys to switch personas →
              </p>
              <PersonaCarousel
                targets={targets}
                activeTargetId={activeTargetId}
                onSelect={handleTargetSelect}
                disabled={isStreaming}
                variant="welcome"
              />
            </div>

            {/* Composer area */}
            <div className="mt-10 w-full max-w-xl">
              {error ? (
                <div className="mb-3 flex items-start justify-between gap-3 rounded-xl bg-destructive/5 px-3 py-2">
                  <p className="text-xs text-destructive">{error}</p>
                  <button onClick={() => setError(null)} className="shrink-0 text-destructive/60 hover:text-destructive">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : null}

              <div className="flex gap-3">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message ${activeTarget?.label ?? 'this persona'}…`}
                  rows={1}
                  className="min-h-12 flex-1 resize-none rounded-2xl border border-border bg-card px-4 py-3 text-sm shadow-sm focus:border-primary focus:outline-none"
                  style={{ maxHeight: '160px' }}
                  onInput={(e) => {
                    const el = e.target as HTMLTextAreaElement;
                    el.style.height = 'auto';
                    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
                  }}
                />
                <button
                  onClick={() => void handleSend()}
                  disabled={!input.trim()}
                  className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  Send
                </button>
              </div>

              {/* Subtle starter prompts */}
              {suggestions.length > 0 ? (
                <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1">
                  {suggestions.slice(0, 2).map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSuggestionClick(s)}
                      className="text-xs text-muted-foreground/60 transition-colors hover:text-foreground"
                    >
                      {s.length > 60 ? s.slice(0, 57) + '…' : s}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            {/* Status chips — visible affordances for current setup */}
            <div className="mt-8 flex flex-wrap items-center justify-center gap-2">
              <button
                onClick={() => setShowSettings((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground shadow-sm transition-colors hover:border-primary/40 hover:bg-muted"
                title="Change model or credentials"
              >
                <span className="text-muted-foreground">Model:</span>
                <span>{PROVIDER_LABELS[provider]} / {model || '—'}</span>
                {credentialMode === 'user' ? (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[9px] uppercase tracking-wider text-muted-foreground">
                    your key
                  </span>
                ) : null}
              </button>
              <button
                onClick={() => setShowSettings((s) => !s)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors ${
                  responseStyle === 'concise'
                    ? 'border-primary/30 bg-primary/5 text-primary hover:bg-primary/10'
                    : 'border-border bg-card text-foreground hover:border-primary/40 hover:bg-muted'
                }`}
                title="Change reply length"
              >
                <span className="text-muted-foreground">Length:</span>
                <span className="capitalize">{responseStyle}</span>
              </button>
              <button
                onClick={() => setDebateMode((v) => !v)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium shadow-sm transition-colors ${
                  debateMode
                    ? 'border-accent/60 bg-accent/15 text-foreground hover:bg-accent/20'
                    : 'border-border bg-card text-muted-foreground hover:border-primary/40 hover:bg-muted hover:text-foreground'
                }`}
                title="Toggle debate mode — persona challenges your reasoning"
              >
                <span
                  className={`inline-block h-1.5 w-1.5 rounded-full ${
                    debateMode ? 'bg-accent' : 'bg-muted-foreground/40'
                  }`}
                />
                Debate {debateMode ? 'on' : 'off'}
              </button>
              <button
                onClick={() => setShowSettings((s) => !s)}
                className="rounded-full border border-border bg-card p-1.5 text-muted-foreground shadow-sm transition-colors hover:border-primary/40 hover:text-foreground"
                aria-label="Open chat settings"
                title="All settings"
              >
                <Settings className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Conversation layout (messages exist) ────────────────────────────────
  return (
    <div className="flex flex-1 flex-col">

      {/* ── Top bar ─────────────────────────────────────────────────────── */}
      <div className="sticky top-16 z-30 border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <span className="truncate text-sm font-semibold text-foreground">
              {activeTarget?.label}
            </span>
            <span className="ml-2 text-xs text-muted-foreground">
              {activeTarget?.summaryTag}
            </span>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {messages.length > 0 && (
              <button
                onClick={handleClear}
                disabled={isStreaming}
                className="rounded-lg px-2.5 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                Clear
              </button>
            )}
            <button
              onClick={() => setShowPromptModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              title="View the system prompt sent to the model"
            >
              <Eye className="h-3.5 w-3.5" />
              Prompt
            </button>
            <div className="relative">
              <button
                onClick={() => setShowExportMenu((s) => !s)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
              >
                <Download className="h-3.5 w-3.5" />
                Export
              </button>
              {showExportMenu ? (
                <div className="absolute right-0 top-full z-40 mt-1 w-56 overflow-hidden rounded-xl border border-border bg-card shadow-lg">
                  <button
                    onClick={() => {
                      if (!activeTarget) return;
                      downloadText(activeTarget.persona.systemPrompt, `${activeTarget.targetId}-system-prompt.md`, 'text/markdown');
                      setShowExportMenu(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-muted"
                  >
                    System prompt (.md)
                  </button>
                  <button
                    onClick={() => {
                      if (!activeTarget) return;
                      const lines = messages.map((m) => `### ${m.role}\n\n${m.content}\n`).join('\n');
                      downloadText(
                        `# Chat with ${activeTarget.label}\n\n${lines}`,
                        `${activeTarget.targetId}-chat.md`,
                        'text/markdown'
                      );
                      setShowExportMenu(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-muted"
                  >
                    Conversation (.md)
                  </button>
                  <button
                    onClick={() => {
                      if (!activeTarget) return;
                      downloadText(
                        JSON.stringify({ target: activeTarget.targetId, label: activeTarget.label, messages }, null, 2),
                        `${activeTarget.targetId}-chat.json`,
                        'application/json'
                      );
                      setShowExportMenu(false);
                    }}
                    className="block w-full px-3 py-2 text-left text-xs hover:bg-muted"
                  >
                    Conversation (.json)
                  </button>
                  {profile ? (
                    <button
                      onClick={() => {
                        downloadText(exportProfileJSON(profile), 'psyche-profile.json', 'application/json');
                        setShowExportMenu(false);
                      }}
                      className="block w-full border-t border-border px-3 py-2 text-left text-xs hover:bg-muted"
                    >
                      Your profile (.json)
                    </button>
                  ) : null}
                  {profile && activeTarget ? (
                    <button
                      onClick={() => {
                        downloadText(
                          exportAgentBundleJSON(profile, activeTarget.persona),
                          `${activeTarget.targetId}-agent-bundle.json`,
                          'application/json'
                        );
                        setShowExportMenu(false);
                      }}
                      className="block w-full border-t border-border px-3 py-2 text-left text-xs hover:bg-muted"
                    >
                      Agent bundle (.json)
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
            <button
              onClick={() => setShowSettings((s) => !s)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
            >
              <Settings className="h-3.5 w-3.5" />
              Chat Setup
              {showSettings
                ? <ChevronUp className="h-3 w-3 text-muted-foreground" />
                : <ChevronDown className="h-3 w-3 text-muted-foreground" />
              }
            </button>
          </div>
        </div>

        {settingsPanel}
      </div>

      {/* ── Scrollable main area ─────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl flex-1 px-0 pt-4 pb-0">

          {/* ── Persona carousel (compact) ────────────────────────────── */}
          <PersonaCarousel
            targets={targets}
            activeTargetId={activeTargetId}
            onSelect={handleTargetSelect}
            disabled={isStreaming}
            variant="compact"
          />

          {/* ── Messages ────────────────────────────────────────────── */}
          <div className="px-4 pt-2 pb-4 sm:px-6">
            <div
              role="log"
              aria-live="polite"
              aria-atomic="false"
              aria-label="Chat conversation"
              className="space-y-4"
            >
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}
                >
                  {msg.role === 'assistant' ? (
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                      <Bot className="h-4 w-4" />
                    </div>
                  ) : null}
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                      msg.role === 'user'
                        ? 'bg-primary text-primary-foreground'
                        : 'border border-border bg-card'
                    }`}
                  >
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  </div>
                </div>
              ))}

              {isStreaming && streamingContent ? (
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="max-w-[85%] rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-6">
                    <div className="whitespace-pre-wrap">{streamingContent}</div>
                    <span className="ml-1 inline-block h-4 w-1 animate-pulse rounded-full bg-primary/50" />
                  </div>
                </div>
              ) : null}

              {isStreaming && !streamingContent ? (
                <div className="flex gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="rounded-2xl border border-border bg-card px-4 py-4">
                    <div className="flex gap-1">
                      {[0, 150, 300].map((delay) => (
                        <span
                          key={delay}
                          className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40"
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
      </div>

      {/* ── Sticky input bar ────────────────────────────────────────────── */}
      <div className="sticky bottom-0 z-20 border-t border-border bg-card/95 backdrop-blur-sm">
        {error ? (
          <div className="border-b border-destructive/20 bg-destructive/5 px-4 py-2 sm:px-6">
            <div className="mx-auto flex max-w-3xl items-start justify-between gap-3">
              <p className="text-xs text-destructive">{error}</p>
              <button onClick={() => setError(null)} className="shrink-0 text-destructive/60 hover:text-destructive">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}

        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          {!input && messages.length > 0 && suggestions.length > 0 ? (
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
              {suggestions.map((s) => (
                <button
                  key={s}
                  onClick={() => handleSuggestionClick(s)}
                  className="shrink-0 rounded-full border border-border bg-background px-3 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {s.length > 55 ? s.slice(0, 52) + '…' : s}
                </button>
              ))}
            </div>
          ) : null}

          <div className="flex gap-3">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${activeTarget?.label ?? 'this persona'}…`}
              rows={1}
              disabled={isStreaming && !streamingContent}
              className="min-h-12 flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
              style={{ maxHeight: '160px' }}
              onInput={(e) => {
                const el = e.target as HTMLTextAreaElement;
                el.style.height = 'auto';
                el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
              }}
            />
            {isStreaming ? (
              <button
                onClick={handleStop}
                className="rounded-2xl bg-destructive px-5 py-3 text-sm font-semibold text-white transition-opacity hover:opacity-90"
              >
                Stop
              </button>
            ) : (
              <button
                onClick={() => void handleSend()}
                disabled={!input.trim()}
                className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                Send
              </button>
            )}
          </div>

          <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[10px] text-muted-foreground/60">
            <span>{PROVIDER_LABELS[provider]} · {model}{credentialMode === 'user' ? ' · your key' : ''}</span>
            <span className="text-muted-foreground/30">·</span>
            <button
              onClick={() => setShowSettings((s) => !s)}
              className="rounded-full px-1.5 py-0.5 text-[10px] capitalize text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {responseStyle}
            </button>
            {debateMode ? (
              <>
                <span className="text-muted-foreground/30">·</span>
                <button
                  onClick={() => setDebateMode(false)}
                  className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:bg-accent/25"
                >
                  debate on
                </button>
              </>
            ) : null}
          </p>
        </div>
      </div>

      {showPromptModal && activeTarget ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowPromptModal(false)}
        >
          <div
            className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <h3 className="text-sm font-semibold">System prompt</h3>
                <p className="text-xs text-muted-foreground">{activeTarget.label}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(activeTarget.persona.systemPrompt).catch(() => {});
                  }}
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs hover:bg-muted"
                >
                  Copy
                </button>
                <button
                  onClick={() =>
                    downloadText(
                      activeTarget.persona.systemPrompt,
                      `${activeTarget.targetId}-system-prompt.md`,
                      'text/markdown'
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs hover:bg-muted"
                >
                  Download
                </button>
                <button
                  onClick={() => setShowPromptModal(false)}
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre className="flex-1 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[11px] leading-5 text-foreground">
              {activeTarget.persona.systemPrompt}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
