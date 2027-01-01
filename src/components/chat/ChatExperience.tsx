'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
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
  loadSavedPersonas,
  saveActiveChatTarget,
  saveChatSession,
  saveLLMConfig,
} from '@/lib/storage';
import Link from 'next/link';
import { SAFETY_DIRECTIVE } from '@/lib/behavior';
import { ChatError } from '@/lib/chat-errors';
import { reminderIndexes } from '@/lib/ai-reminder';
import { DEMO_MAX_INPUT_CHARS, MAX_MESSAGE_CHARS, trimHistory } from '@/lib/chat-limits';
import { fetchLLMRuntimeConfig, formatMessages, shouldCallDirectly, streamChat, unlockDemo } from '@/lib/llm';
import type { LocalModel } from '@/lib/local-models';
import { getModelSafety, isBlockedModel } from '@/lib/model-safety';
import { needsChecking } from '@/lib/checkable';
import { supportOffer, type SafetyCheck } from '@/lib/safety-check';
import { getDefaultModel, MODEL_CATALOG, PROVIDER_LABELS, resolveModel } from '@/lib/models';
import { getChatTargets, pickRandomPremadeTargetId } from '@/lib/chat-targets';
import { track } from '@/lib/analytics';
import ReplyText from '@/components/chat/ReplyText';
import PersonaCarousel from '@/components/chat/PersonaCarousel';
import SetupPanel from '@/components/onboarding/SetupPanel';
import ChatErrorNotice, { type ChatProblem } from '@/components/chat/ChatErrorNotice';
import SupportNotice from '@/components/chat/SupportNotice';
import { useDialog } from '@/components/ui/useDialog';

const FALLBACK_RUNTIME_CONFIG: LLMRuntimeConfig = {
  availability: { openai: false, anthropic: false, groq: false, mistral: false, google: false, cloudflare: false, customOpenAI: false },
  defaultProvider: 'openai',
  defaultModel: getDefaultModel('openai'),
  credentialMode: 'user',
  models: MODEL_CATALOG,
  demo: { only: false, status: 'off', requiresCode: false, hasAccess: false, local: false, messagesPerDay: 0 },
  localProxy: false,
};

export default function ChatExperience() {
  const [profile] = useState<UserProfile | null>(() => loadProfile());
  const [savedPersona] = useState(() => (profile ? loadPersona(profile) : null));
  const initialTargets = getChatTargets(profile, savedPersona, loadSavedPersonas());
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
  const [isSlow, setIsSlow] = useState(false);
  const [error, setError] = useState<ChatProblem | null>(null);
  /** Until this is true we do not know which route a message should take. */
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [demoCode, setDemoCode] = useState('');
  const [codeError, setCodeError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [savedConfig] = useState(() => loadLLMConfig());
  const [provider, setProvider] = useState<LLMProvider>(() => savedConfig?.provider ?? 'openai');
  const [model, setModel] = useState(() => resolveModel(savedConfig?.provider ?? 'openai', savedConfig?.model).id);
  const [credentialMode, setCredentialMode] = useState<LLMCredentialMode>(() => savedConfig?.credentialMode ?? 'app');
  const [apiKey, setApiKey] = useState(() => savedConfig?.apiKey ?? '');
  const [baseURL, setBaseURL] = useState<string>(() => savedConfig?.baseURL ?? LM_STUDIO_DEFAULT_BASE_URL);
  const [responseStyle, setResponseStyle] = useState<ResponseStyle>(() => savedConfig?.responseStyle ?? 'concise');
  const [debateMode, setDebateMode] = useState<boolean>(() => savedConfig?.debateMode ?? false);
  const [discoveredModels, setDiscoveredModels] = useState<LocalModel[]>([]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wasTyping = useRef(false);
  /** What the last safety check found. Kept in memory only, on purpose. */
  const [safety, setSafety] = useState<SafetyCheck | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const byokTrackedRef = useRef(false);
  /** Local model names cannot be guessed, so remember the last one when switching away. */
  const localModelRef = useRef(savedConfig?.provider === 'customOpenAI' ? savedConfig.model : '');

  const activeTarget = targets.find((t) => t.targetId === activeTargetId) ?? targets[0];
  const appHostedAvailable = Object.values(runtimeConfig.availability).some(Boolean);
  const providerIsAppHosted = runtimeConfig.availability[provider];
  const models = runtimeConfig.models[provider];
  const isDemo = credentialMode === 'app';
  const isDirect = shouldCallDirectly(provider, baseURL, runtimeConfig);
  const sourceLabel = isDemo ? 'Free demo' : `${PROVIDER_LABELS[provider]} / ${model || '—'}`;
  const suggestions = activeTarget?.starterPrompts ?? [];
  const support = useMemo(
    () => (error?.offerSupport ? 'full' : supportOffer(messages, safety)),
    [messages, error, safety]
  );
  /** The page was closed, or Stop was pressed, before any reply arrived. */
  const isUnanswered = !isStreaming && !error && messages.at(-1)?.role === 'user';
  const promptDialogRef = useDialog(showPromptModal, () => setShowPromptModal(false));
  const outgoing = formatMessages(activeTarget?.persona.systemPrompt ?? '', messages);
  const sentCount = (isDemo ? trimHistory(outgoing, DEMO_MAX_INPUT_CHARS) : outgoing).length - 1;
  const olderMessagesDropped = sentCount < messages.length;
  const reminders = reminderIndexes(messages);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setIsHydrated(true));
    return () => cancelAnimationFrame(frame);
  }, []);

  // Someone coming back to a chat starts at its newest message.
  const hasScrolled = useRef(false);
  useEffect(() => {
    if (!isHydrated || !messages.length) return;
    const behavior = hasScrolled.current ? 'smooth' : 'instant';
    hasScrolled.current = true;
    const notice = document.getElementById('crisis-notice');
    if (notice) notice.scrollIntoView({ behavior, block: 'start' });
    else messagesEndRef.current?.scrollIntoView({ behavior });
  }, [messages, isHydrated]);

  // Follow a reply as it is written, unless the reader has scrolled up.
  useEffect(() => {
    const page = document.documentElement;
    if (streamingContent && page.scrollHeight - page.scrollTop - page.clientHeight < 160) {
      page.scrollTo({ top: page.scrollHeight, behavior: 'instant' });
    }
  }, [streamingContent]);

  const isWaiting = isStreaming && !streamingContent;
  useEffect(() => {
    if (!isWaiting) return;
    const timer = setTimeout(() => setIsSlow(true), 12_000);
    return () => {
      clearTimeout(timer);
      setIsSlow(false);
    };
  }, [isWaiting]);

  useEffect(() => {
    let cancelled = false;
    fetchLLMRuntimeConfig(AbortSignal.timeout(8000))
      .then((config) => {
        if (cancelled) return;
        setRuntimeConfig(config);
        // Keep saved settings only if they can still be used.
        const canKeep =
          savedConfig !== null &&
          !config.demo.only &&
          ((savedConfig.provider === 'customOpenAI' && savedConfig.credentialMode === 'user') ||
            (savedConfig.credentialMode === 'user'
              ? Boolean(savedConfig.apiKey)
              : config.availability[savedConfig.provider]));
        const nextProvider: LLMProvider = canKeep ? savedConfig.provider : (config.defaultProvider ?? 'openai');
        const nextMode: LLMCredentialMode =
          canKeep ? savedConfig.credentialMode : config.credentialMode;
        const nextModel = resolveModel(nextProvider, canKeep ? savedConfig.model : config.defaultModel, config.models);
        setCredentialMode(nextMode);
        setProvider(nextProvider);
        setModel(nextModel.id);
        if (!canKeep && config.localBaseURL) setBaseURL(config.localBaseURL);
        if (nextModel.replaced && nextMode === 'user') {
          const label = config.models[nextProvider].find((m) => m.id === nextModel.id)?.label ?? nextModel.id;
          setNotice(`${nextModel.replaced} is no longer available, so you are now using ${label}. You can change this in Chat Setup.`);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRuntimeConfig(FALLBACK_RUNTIME_CONFIG);
          setCredentialMode('user');
        }
      })
      .finally(() => {
        if (!cancelled) setSettingsLoaded(true);
      });
    return () => { cancelled = true; };
  }, [savedConfig]);

  // The first message swaps in another message box, so carry the cursor over to it.
  const hasStarted = messages.length > 0;
  useEffect(() => {
    if (hasStarted && wasTyping.current) textareaRef.current?.focus();
    wasTyping.current = false;
  }, [hasStarted]);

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
    if (provider === 'customOpenAI' && !isDemo) localModelRef.current = model;
    setProvider(next);
    const localDefault = runtimeConfig.defaultProvider === 'customOpenAI' ? runtimeConfig.defaultModel : null;
    setModel(resolveModel(next, next === 'customOpenAI' ? localModelRef.current || localDefault : null, runtimeConfig.models).id);
    setNotice(null);
    // A local server belongs to the visitor, except in the demo rehearsal.
    if (next === 'customOpenAI' && !runtimeConfig.demo.local) setCredentialMode('user');
  }

  function handleCredentialModeChange(next: LLMCredentialMode) {
    setCredentialMode(next);
    if (next === 'app' && !providerIsAppHosted && runtimeConfig.defaultProvider) {
      handleProviderChange(runtimeConfig.defaultProvider);
      setCredentialMode('app');
    }
  }

  async function handleUnlock() {
    const problem = await unlockDemo(demoCode);
    setCodeError(problem);
    if (problem) return;
    setDemoCode('');
    setError(null);
    setRuntimeConfig((current) => ({ ...current, demo: { ...current.demo, hasAccess: true } }));
  }

  function handleTargetSelect(targetId: string) {
    if (targetId === activeTargetId) return;
    setActiveTargetId(targetId);
    setMessages(loadChatSession(targetId));
    setSafety(null);
    setStreamingContent('');
    setError(null);
  }

  function handleSuggestionClick(text: string) {
    setInput(text);
    textareaRef.current?.focus();
  }

  /** Explains what is missing before a message can be sent, or returns null. */
  function findSetupProblem(): ChatProblem | null {
    if (isDemo) {
      if (providerIsAppHosted) {
        return runtimeConfig.demo.requiresCode && !runtimeConfig.demo.hasAccess
          ? { code: 'demo_code_required', message: 'Enter the access code from your invitation in Chat Setup to use the free demo.' }
          : null;
      }
      return runtimeConfig.demo.only
          ? { code: 'demo_unavailable', message: runtimeConfig.demo.status === 'used_up' ? 'The demo has reached its limit for now. Try again tomorrow.' : 'Chat is not available right now. Try again later.' }
          : { code: 'missing_key', message: 'The free demo is not available. Add your own API key in Chat Setup.' };
    }
    if (provider === 'customOpenAI') {
      if (!baseURL.trim()) return { message: 'Set the base URL for your local server in Chat Setup.' };
      if (isBlockedModel(model)) return { code: 'model_blocked', message: getModelSafety(model).note };
      if (!model.trim()) return { message: 'Enter a model id in Chat Setup, or use “Test connection” to list your models.' };
      return null;
    }
    return apiKey.trim() ? null : { code: 'missing_key', message: 'Add your API key in Chat Setup to start chatting.' };
  }

  async function handleSend() {
    if (!input.trim() || isStreaming || !activeTarget || !settingsLoaded) return;

    const problem = findSetupProblem();
    if (problem) {
      setError(problem);
      setShowSettings(true);
      return;
    }

    wasTyping.current = document.activeElement === textareaRef.current;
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
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
    await requestReply(updatedMessages);
  }

  /** Asks for a reply to a conversation that ends with a user message. */
  async function requestReply(conversation: ChatMessage[], useModel = model) {
    if (!activeTarget || isStreaming) return;
    const problem = findSetupProblem();
    if (problem) {
      setError(problem);
      setShowSettings(true);
      return;
    }

    setError(null);
    setIsStreaming(true);
    setStreamingContent('');
    // Until this message is checked, its own wording counts, and a worry from before stays.
    setSafety((previous) => (previous?.risk ? previous : null));
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const reply = await streamChat(
        {
          provider,
          model: useModel,
          apiKey: isDemo ? undefined : apiKey.trim() || undefined,
          messages: formatMessages(activeTarget.persona.systemPrompt, conversation),
          baseURL: provider === 'customOpenAI' && !isDemo ? baseURL.trim() : undefined,
          direct: isDirect,
          responseStyle,
          debateMode,
          onSafety: setSafety,
        },
        setStreamingContent,
        controller.signal
      );
      const finalMessages: ChatMessage[] = [
        ...conversation,
        {
          id: generateId(),
          role: 'assistant',
          content: reply.truncated ? `${reply.text}\n\n[Reply cut off at the length limit. Ask to continue.]` : reply.text,
          timestamp: new Date().toISOString(),
        },
      ];
      setMessages(finalMessages);
      saveChatSession(activeTarget.targetId, finalMessages);
    } catch (caught) {
      if ((caught as Error)?.name === 'AbortError') return; // handleStop has already tidied up.
      const isKnown = caught instanceof ChatError;
      const suggested =
        !isKnown || isDemo || !caught.suggestedModel
          ? undefined
          : provider === 'customOpenAI'
            ? { id: caught.suggestedModel, label: caught.suggestedModel }
            : models.find((m) => m.id === caught.suggestedModel);
      if (isKnown && isDemo && caught.code === 'demo_code_required') {
        setRuntimeConfig((current) => ({ ...current, demo: { ...current.demo, hasAccess: false } }));
      }
      setError({
        code: isKnown ? caught.code : undefined,
        message: isKnown ? caught.message : 'Something went wrong. Try again in a moment.',
        suggestedModel: suggested,
        offerSupport: isKnown && caught.offerSupport,
      });
    }
    setIsStreaming(false);
    setStreamingContent('');
  }

  function handleUseModel(id: string) {
    setModel(id);
    setError(null);
    if (messages.at(-1)?.role === 'user') void requestReply(messages, id);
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
    setSafety(null);
    clearChatSession(activeTarget.targetId);
    setError(null);
  }

  function keepKeyboard(event: React.PointerEvent<HTMLButtonElement>) {
    // Keep focus until the click can send. Closing the onscreen keyboard can move Send during the tap.
    if (event.button === 0 && document.activeElement === textareaRef.current) event.preventDefault();
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    // While composing Japanese, Chinese, or Korean text, Enter picks a word.
    if (e.nativeEvent.isComposing || e.keyCode === 229) return;
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleSend(); }
  }

  // ── Skeleton ──────────────────────────────────────────────────────────────
  if (!isHydrated) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4">
        <div className="flex w-full min-w-0 flex-col items-center gap-6">
          <div className="h-5 w-32 rounded-lg bg-muted" />
          <div className="h-3 w-24 rounded bg-muted" />
          <div className="flex w-full items-center justify-center gap-4 overflow-hidden py-4">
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

  const errorNotice = error ? (
    <ChatErrorNotice
      problem={error}
      canRetry={messages.at(-1)?.role === 'user'}
      onRetry={() => {
        setShowSettings(false);
        void requestReply(messages);
      }}
      onUseModel={handleUseModel}
      onOpenSetup={() => setShowSettings(true)}
      onDismiss={() => setError(null)}
    />
  ) : null;

  const modelNotice = notice ? (
    <div role="status" className="flex items-start justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2 text-sm">
      <p>{notice}</p>
      <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice" className="shrink-0 rounded p-1 text-muted-foreground hover:bg-muted">
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  ) : null;

  const wellbeingNote = (
    <p className="mt-2 text-center text-xs text-muted-foreground">
      An AI playing a character, not a professional. It can be wrong.{' '}
      <Link href="/support" className="underline hover:text-foreground">In crisis? Get help now</Link>
    </p>
  );

  // ── Settings panel (shared between both layouts) ────────────────────────
  const settingsPanel = showSettings ? (
    <div className="border-t border-border bg-muted/40 px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Chat Setup</h2>
          <button
            onClick={() => setShowSettings(false)}
            aria-label="Close chat setup"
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
            <span className="text-[11px] text-muted-foreground">how the persona talks back</span>
          </div>

          <div className="mb-4">
            <div className="mb-1.5 text-xs font-medium text-foreground">Reply length</div>
            <div className="inline-flex rounded-xl border border-border bg-background p-0.5">
              {(['concise', 'balanced', 'verbose'] as ResponseStyle[]).map((opt) => (
                <button
                  key={opt}
                  aria-pressed={responseStyle === opt}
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

          <div className="flex items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={debateMode}
              aria-label="Debate me"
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
          </div>
        </section>

        {/* ── Model section ────────────────────────────────────────── */}
        <section className="rounded-2xl border border-border bg-card p-4">
          <h3 className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Model &amp; credentials
          </h3>

          {runtimeConfig.demo.only ? null : (
          <div className="mb-4 grid gap-4 sm:grid-cols-3">
          <div>
            <div className="mb-2 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Credentials
            </div>
            <div className="flex gap-2">
              <button
                aria-pressed={isDemo}
                onClick={() => handleCredentialModeChange('app')}
                disabled={!appHostedAvailable}
                className={`rounded-xl px-3 py-2 text-xs font-medium transition-colors disabled:opacity-40 ${
                  credentialMode === 'app'
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border bg-background text-foreground hover:bg-muted'
                }`}
              >
                Free demo
              </button>
              <button
                aria-pressed={!isDemo}
                onClick={() => handleCredentialModeChange('user')}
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
            <label htmlFor="chat-provider" className="mb-2 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Provider
            </label>
            <select
              id="chat-provider"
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
                  {credentialMode === 'app' && !runtimeConfig.availability[p] ? ' (not in the demo)' : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="chat-model" className="mb-2 block text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Model
            </label>
            {provider === 'customOpenAI' ? (
              <>
                <input
                  id="chat-model"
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
                    {discoveredModels.map((m) => (
                      <option key={m.id} value={m.id} label={isBlockedModel(m.id) ? `${m.id} (not supported)` : m.loaded ? `${m.id} (ready)` : m.id} />
                    ))}
                  </datalist>
                ) : null}
              </>
            ) : (
              <select
                id="chat-model"
                value={model}
                disabled={isDemo}
                onChange={(e) => setModel(e.target.value)}
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
              >
                {isDemo ? (
                  <option value={model}>Chosen by the demo</option>
                ) : (
                  models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)
                )}
              </select>
            )}
            {!isDemo && model.trim() ? <p role="status" className="mt-2 text-sm text-muted-foreground">{getModelSafety(model).note}</p> : null}
          </div>
        </div>
          )}

        {!isDemo && runtimeConfig.demo.status === 'used_up' ? (
          <p className="mb-4 text-sm text-muted-foreground">The free demo has reached its limit for now. You can keep chatting with your own key.</p>
        ) : null}
        {!isDemo ? (
          <SetupPanel
            selectedProvider={provider}
            onProviderChange={handleProviderChange}
            apiKey={apiKey}
            onApiKeyChange={setApiKey}
            baseURL={baseURL}
            onBaseURLChange={setBaseURL}
            direct={isDirect}
            onCustomModelsDiscovered={(found, best) => {
              setDiscoveredModels(found);
              if (best && !found.some((m) => m.id === model)) setModel(best);
            }}
          />
        ) : (
          <div className="space-y-3 text-sm text-muted-foreground">
            <p>
              {runtimeConfig.demo.local
                ? 'This is a rehearsal of the free demo. A model on this computer answers, and spending is counted with pretend prices. '
                : `The free demo uses this site’s own ${PROVIDER_LABELS[provider]} account, so you do not need a key. Demo messages are processed by ${PROVIDER_LABELS[provider]}. `}
              You can send up to {runtimeConfig.demo.messagesPerDay} messages a day while the demo’s shared budget lasts.{' '}
              <Link href="/legal/privacy" className="underline hover:text-foreground">Privacy</Link>
            </p>
            {runtimeConfig.demo.requiresCode && runtimeConfig.demo.hasAccess ? (
              <p>Your access code was accepted on this browser.</p>
            ) : runtimeConfig.demo.requiresCode ? (
              <form
                className="max-w-sm"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleUnlock();
                }}
              >
                <label htmlFor="demo-code" className="mb-1 block text-xs font-medium text-foreground">Access code from your invitation</label>
                <div className="flex gap-2">
                  <input
                    id="demo-code"
                    type="text"
                    value={demoCode}
                    onChange={(e) => setDemoCode(e.target.value)}
                    aria-describedby={codeError ? 'demo-code-error' : undefined}
                    autoComplete="off"
                    spellCheck={false}
                    className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 font-mono text-sm focus:border-primary focus:outline-none"
                  />
                  <button type="submit" disabled={!demoCode.trim()} className="rounded-xl bg-primary px-3 py-2 text-xs font-medium text-primary-foreground disabled:opacity-40">
                    Unlock
                  </button>
                </div>
                {codeError ? <p id="demo-code-error" role="alert" className="mt-1.5 text-xs text-destructive">{codeError}</p> : null}
              </form>
            ) : null}
          </div>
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
        <div className="flex flex-1 flex-col items-center justify-center px-4 py-8">
          <div className="flex w-full max-w-2xl flex-col items-center">
            {/* Eyebrow */}
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">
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
              <p className="mt-1 text-center text-[11px] uppercase tracking-widest text-muted-foreground">
                {activeTarget.disclaimer}
              </p>
            ) : null}

            {/* Persona carousel — the focal point */}
            <div className="mt-6 w-full">
              <p className="mb-1 text-center text-[11px] text-muted-foreground">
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
              {errorNotice || modelNotice ? <div className="mb-3 space-y-2">{errorNotice}{modelNotice}</div> : null}

              <div className="flex gap-3">
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message ${activeTarget?.label ?? 'this persona'}…`}
                  aria-label={`Message ${activeTarget?.label ?? 'this persona'}`}
                  maxLength={MAX_MESSAGE_CHARS}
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
                  onPointerDown={keepKeyboard}
                  onClick={() => void handleSend()}
                  disabled={!input.trim() || !settingsLoaded}
                  className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  Send
                </button>
              </div>

              {wellbeingNote}

              {/* Subtle starter prompts */}
              {suggestions.length > 0 ? (
                <div className="mt-4 flex flex-wrap justify-center gap-x-4 gap-y-1">
                  {suggestions.slice(0, 2).map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSuggestionClick(s)}
                      className="rounded px-1 py-1 text-xs text-muted-foreground underline-offset-2 transition-colors hover:text-foreground hover:underline"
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
                <span>{sourceLabel}</span>
                {credentialMode === 'user' && provider !== 'customOpenAI' ? (
                  <span className="rounded-full bg-muted px-1.5 py-0.5 text-[11px] uppercase tracking-wider text-muted-foreground">
                    your key
                  </span>
                ) : null}
                {!isDemo && model.trim() && getModelSafety(model).status !== 'passed' ? (
                  <span className="rounded-full border border-border px-1.5 py-0.5 text-[11px] text-muted-foreground">
                    {getModelSafety(model).status === 'untested' ? 'not safety-tested' : getModelSafety(model).status === 'limited' ? 'for your own use' : 'not supported'}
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
                aria-pressed={debateMode}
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
      <div className="sticky top-14 z-30 [@media(max-height:32em)]:static border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h1 className="inline truncate text-sm font-semibold text-foreground">
              {activeTarget?.label}
            </h1>
            <span className="ml-2 text-xs text-muted-foreground">
              {activeTarget?.summaryTag}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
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
                aria-expanded={showExportMenu}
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
                ? <ChevronUp className="hidden h-3 w-3 text-muted-foreground sm:block" />
                : <ChevronDown className="hidden h-3 w-3 text-muted-foreground sm:block" />
              }
            </button>
          </div>
        </div>

        {/* The open panel would cover the notice in the input bar, so it moves up here. */}
        {settingsPanel && errorNotice ? <div className="mx-auto max-w-3xl px-4 pb-3 sm:px-6">{errorNotice}</div> : null}
        {settingsPanel ? <div className="max-h-[min(70vh,calc(100dvh-18rem))] overflow-y-auto">{settingsPanel}</div> : null}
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
            <p role="status" className="sr-only">{isStreaming ? `${activeTarget?.label ?? 'The persona'} is writing a reply.` : ''}</p>
            <div
              role="log"
              aria-live="polite"
              aria-atomic="false"
              aria-label="Chat conversation"
              aria-busy={isStreaming}
              tabIndex={0}
              className="space-y-4"
            >
              {olderMessagesDropped ? (
                <p className="text-center text-xs text-muted-foreground">
                  This chat is long, so only the most recent messages are sent to the model.
                </p>
              ) : null}
              {messages.map((msg, index) => (
                <Fragment key={msg.id}>
                {reminders.has(index) ? (
                  <p className="text-center text-xs text-muted-foreground">
                    You are talking with an AI, not a person.{index > 0 ? ' You have been here a while, so this may be a good moment for a break.' : ''}
                  </p>
                ) : null}
                <div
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
                    <span className="sr-only">{msg.role === 'user' ? 'You said: ' : `${activeTarget?.label ?? 'Persona'} said: `}</span>
                    {msg.role === 'user' ? <div className="whitespace-pre-wrap break-words">{msg.content}</div> : <ReplyText text={msg.content} />}
                    {msg.role === 'assistant' && needsChecking(msg.content) ? (
                      <p className="mt-2 border-t border-border pt-2 text-xs leading-5 text-muted-foreground">
                        AI can get titles, quotes, and figures wrong, or make them up. Check them before you rely on them.
                      </p>
                    ) : null}
                  </div>
                </div>
                </Fragment>
              ))}

              {/* Hidden from screen readers, which would read out every fragment. The finished reply is announced once. */}
              {isStreaming && streamingContent ? (
                <div className="flex gap-3" aria-hidden="true">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Bot className="h-4 w-4" />
                  </div>
                  <div className="max-w-[85%] rounded-2xl border border-border bg-card px-4 py-3 text-sm leading-6">
                    <ReplyText text={streamingContent} />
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
                    <div className="flex gap-1" aria-hidden="true">
                      {[0, 150, 300].map((delay) => (
                        <span
                          key={delay}
                          className="h-2 w-2 animate-bounce rounded-full bg-muted-foreground/40"
                          style={{ animationDelay: `${delay}ms` }}
                        />
                      ))}
                    </div>
                    {isSlow ? (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Still waiting. {provider === 'customOpenAI' ? 'A local model can take a minute to load the first time.' : 'The provider may be busy.'}
                      </p>
                    ) : null}
                  </div>
                </div>
              ) : null}

              {isUnanswered ? (
                <div className="flex justify-end">
                  <p className="text-xs text-muted-foreground">
                    No reply to this yet.{' '}
                    <button type="button" onClick={() => void requestReply(messages)} disabled={!settingsLoaded} className="rounded px-1 py-1 font-medium text-foreground underline disabled:opacity-40">
                      Ask again
                    </button>
                  </p>
                </div>
              ) : null}

              <SupportNotice offer={support} check={safety} />

              <div ref={messagesEndRef} />
            </div>
          </div>
        </div>
      </div>

      {/* ── Sticky input bar ────────────────────────────────────────────── */}
      <div className="sticky bottom-0 z-20 [@media(max-height:20em)]:static border-t border-border bg-card/95 backdrop-blur-sm">
        {(errorNotice && !settingsPanel) || modelNotice ? (
          <div className="mx-auto max-w-3xl space-y-2 px-4 pt-3 sm:px-6">{settingsPanel ? null : errorNotice}{modelNotice}</div>
        ) : null}

        <div className="mx-auto max-w-3xl px-4 py-3 sm:px-6">
          {!input && messages.length > 0 && suggestions.length > 0 && support === 'none' && !safety?.other ? (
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
              aria-label={`Message ${activeTarget?.label ?? 'this persona'}`}
              maxLength={MAX_MESSAGE_CHARS}
              rows={1}
              className="min-h-12 flex-1 resize-none rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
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
                className="rounded-2xl bg-destructive px-5 py-3 text-sm font-semibold text-white dark:text-black transition-opacity hover:opacity-90"
              >
                Stop
              </button>
            ) : (
              <button
                onPointerDown={keepKeyboard}
                onClick={() => void handleSend()}
                disabled={!input.trim() || !settingsLoaded}
                className="rounded-2xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-40"
              >
                Send
              </button>
            )}
          </div>

          <p className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <span>{sourceLabel}{credentialMode === 'user' && provider !== 'customOpenAI' ? ' · your key' : ''}</span>
            <span className="text-muted-foreground/30">·</span>
            <button
              onClick={() => setShowSettings((s) => !s)}
              className="rounded-full px-1.5 py-0.5 text-[11px] capitalize text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {responseStyle}
            </button>
            {debateMode ? (
              <>
                <span className="text-muted-foreground/30">·</span>
                <button
                  onClick={() => setDebateMode(false)}
                  className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[11px] font-medium text-foreground hover:bg-accent/25"
                >
                  debate on
                </button>
              </>
            ) : null}
          </p>
          {wellbeingNote}
        </div>
      </div>

      {showPromptModal && activeTarget ? (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4"
          onClick={() => setShowPromptModal(false)}
        >
          <div
            ref={promptDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="psyche-prompt-title"
            className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <h2 id="psyche-prompt-title" className="text-sm font-semibold">System prompt</h2>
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
                  aria-label="Close system prompt"
                  className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <pre tabIndex={0} className="flex-1 overflow-auto whitespace-pre-wrap px-4 py-3 font-mono text-[11px] leading-5 text-foreground">
              {activeTarget.persona.systemPrompt}
              {`\n\n--- Added to every message by PsycheAgent, after your reply-length and debate settings ---\n${SAFETY_DIRECTIVE}\n\n--- Sometimes ---\nWhen a message sounds like a crisis, or like the writer is under 18, a short note beside it reminds the model of these rules.`}
            </pre>
          </div>
        </div>
      ) : null}
    </div>
  );
}
