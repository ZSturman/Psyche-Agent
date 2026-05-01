'use client';

import { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronUp,
  Settings,
  X,
} from 'lucide-react';
import {
  ALL_MODELS_BY_PROVIDER,
  ChatMessage,
  LLMCredentialMode,
  LLMProvider,
  LLMRuntimeConfig,
  UserProfile,
} from '@/types/profile';
import {
  clearChatSession,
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
  availability: { openai: false, anthropic: false, groq: false, mistral: false, google: false },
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
};

function getDefaultModel(provider: LLMProvider): string {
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
  const [savedConfig] = useState(() => loadLLMConfig());
  const [provider, setProvider] = useState<LLMProvider>(() => savedConfig?.provider ?? 'openai');
  const [model, setModel] = useState(() => savedConfig?.model ?? getDefaultModel(savedConfig?.provider ?? 'openai'));
  const [credentialMode, setCredentialMode] = useState<LLMCredentialMode>(() => savedConfig?.credentialMode ?? 'app');
  const [apiKey, setApiKey] = useState(() => savedConfig?.apiKey ?? '');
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
        const nextMode = savedConfig?.credentialMode ?? config.credentialMode;
        const fallbackProvider = config.defaultProvider ?? 'openai';
        const nextProvider =
          savedConfig?.provider &&
          (nextMode === 'user' || config.availability[savedConfig.provider])
            ? savedConfig.provider
            : fallbackProvider;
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
    saveLLMConfig({ provider, model, credentialMode, apiKey: credentialMode === 'user' ? apiKey : undefined });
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
  }, [apiKey, credentialMode, model, provider]);

  function handleProviderChange(next: LLMProvider) {
    setProvider(next);
    setModel(getDefaultModel(next));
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

    if (credentialMode === 'user' && !apiKey.trim()) {
      setError('Add your API key in Chat Setup to start chatting.');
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
        controller.signal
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
      <div className="mx-auto max-w-3xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Chat Setup</h2>
          <button
            onClick={() => setShowSettings(false)}
            className="rounded-lg p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-6 grid gap-4 sm:grid-cols-3">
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
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
            >
              {models.map((m) => (
                <option key={m.id} value={m.id}>{m.label}</option>
              ))}
            </select>
          </div>
        </div>

        {credentialMode === 'user' ? (
          <SetupPanel
            selectedProvider={provider}
            onProviderChange={handleProviderChange}
            apiKey={apiKey}
            onApiKeyChange={setApiKey}
          />
        ) : (
          <p className="text-xs text-muted-foreground">
            {appHostedAvailable
              ? `Using the app-hosted key for ${PROVIDER_LABELS[provider]}. No personal key required.`
              : 'No server keys are configured. Switch to "Your key" to add your own API key.'}
          </p>
        )}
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
            {/* Persona heading */}
            <h1 className="text-xl font-semibold text-foreground sm:text-2xl">
              {activeTarget?.label}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {activeTarget?.summaryTag}
            </p>

            {/* Persona carousel — the focal point */}
            <div className="mt-8 w-full">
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

            {/* De-emphasized footer */}
            <div className="mt-6 flex items-center gap-2">
              <p className="text-[10px] text-muted-foreground/40">
                {PROVIDER_LABELS[provider]} · {model}
                {credentialMode === 'user' ? ' · your key' : ''}
              </p>
              <button
                onClick={() => setShowSettings((s) => !s)}
                className="rounded-md p-1 text-muted-foreground/30 transition-colors hover:text-muted-foreground"
                aria-label="Chat settings"
              >
                <Settings className="h-3 w-3" />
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

          <p className="mt-2 text-center text-[10px] text-muted-foreground/50">
            {PROVIDER_LABELS[provider]} · {model}
            {credentialMode === 'user' ? ' · your key' : ''}
          </p>
        </div>
      </div>
    </div>
  );
}
