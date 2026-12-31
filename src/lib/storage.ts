import { ensureProfile, refreshWorldviewInferences } from '@/lib/profile';
import { refreshPersona } from '@/lib/transformer';
import { AgentPersona, ChatMessage, LLMConfig, SavedPersona, UserProfile } from '@/types/profile';

const STORAGE_KEYS = {
  PROFILE: 'psyche-agent-profile',
  PERSONA: 'psyche-agent-persona',
  LLM_CONFIG: 'psyche-agent-llm-config',
  CHAT_HISTORY: 'psyche-agent-chat-history',
  CHAT_SESSIONS: 'psyche-agent-chat-sessions',
  ACTIVE_CHAT_TARGET: 'psyche-agent-active-chat-target',
  PROFILE_HISTORY: 'psyche-agent-profile-history',
  SAVED_PERSONAS: 'psyche-agent-saved-personas',
  ASSESSMENT_DRAFTS: 'psyche-agent-assessment-drafts',
} as const;

function getItem<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;

  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function setItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage is full or blocked. Keep working from memory rather than crashing.
    console.warn('[psyche-agent] could not save to this browser’s storage');
  }
}

function normalizeLLMConfig(config: unknown): LLMConfig | null {
  if (!config || typeof config !== 'object') return null;

  const candidate = config as Partial<LLMConfig> & { apiKey?: unknown; baseURL?: unknown };
  const validProviders = ['openai', 'anthropic', 'groq', 'mistral', 'google', 'cloudflare', 'customOpenAI'];
  if (typeof candidate.provider !== 'string' || !validProviders.includes(candidate.provider)) {
    return null;
  }

  if (typeof candidate.model !== 'string' || !candidate.model.trim()) {
    return null;
  }

  const apiKey = typeof candidate.apiKey === 'string' && candidate.apiKey.trim()
    ? candidate.apiKey.trim()
    : undefined;

  const baseURL = typeof candidate.baseURL === 'string' && candidate.baseURL.trim()
    ? candidate.baseURL.trim()
    : undefined;

  const credentialMode: 'app' | 'user' =
    candidate.credentialMode === 'app'
      ? 'app'
      : apiKey || candidate.provider === 'customOpenAI'
        ? 'user'
        : 'app';

  const validStyles = ['concise', 'balanced', 'verbose'] as const;
  const rawStyle = (candidate as { responseStyle?: unknown }).responseStyle;
  const responseStyle = typeof rawStyle === 'string' && (validStyles as readonly string[]).includes(rawStyle)
    ? (rawStyle as LLMConfig['responseStyle'])
    : 'concise';

  const rawDebate = (candidate as { debateMode?: unknown }).debateMode;
  const debateMode = typeof rawDebate === 'boolean' ? rawDebate : false;

  return {
    provider: candidate.provider,
    model: candidate.model,
    credentialMode,
    apiKey,
    baseURL,
    responseStyle,
    debateMode,
  };
}

function normalizeProfile(profile: unknown): UserProfile | null {
  const ensured = ensureProfile(profile);
  return ensured ? refreshWorldviewInferences(ensured) : null;
}

export function saveProfile(profile: UserProfile): void {
  const normalized = normalizeProfile(profile);
  if (!normalized) return;

  setItem(STORAGE_KEYS.PROFILE, normalized);

  const history = getProfileHistory();
  const index = history.findIndex((candidate) => candidate.metadata.id === normalized.metadata.id);
  if (index >= 0) {
    history[index] = normalized;
  } else {
    history.unshift(normalized);
  }

  setItem(STORAGE_KEYS.PROFILE_HISTORY, history.slice(0, 10));
}

export function loadProfile(): UserProfile | null {
  const raw = getItem<unknown>(STORAGE_KEYS.PROFILE);
  const normalized = normalizeProfile(raw);
  if (normalized) {
    setItem(STORAGE_KEYS.PROFILE, normalized);
  }
  return normalized;
}

export function getProfileHistory(): UserProfile[] {
  const raw = getItem<unknown[]>(STORAGE_KEYS.PROFILE_HISTORY) || [];
  const normalized = raw
    .map((item) => normalizeProfile(item))
    .filter((item): item is UserProfile => Boolean(item));

  if (normalized.length) {
    setItem(STORAGE_KEYS.PROFILE_HISTORY, normalized);
  }

  return normalized;
}

export function savePersona(persona: AgentPersona): void {
  setItem(STORAGE_KEYS.PERSONA, persona);
}

/**
 * The persona for this profile. It is rebuilt from the profile as it is now, so
 * a corrected score takes effect, and sections the person edited are kept.
 */
export function loadPersona(profile: UserProfile): AgentPersona | null {
  const saved = getItem<AgentPersona>(STORAGE_KEYS.PERSONA);
  return saved?.blueprint && saved.profileId === profile.metadata.id ? refreshPersona(profile, saved) : null;
}

export const MAX_SAVED_PERSONAS = 12;

export function loadSavedPersonas(): SavedPersona[] {
  const saved = getItem<SavedPersona[]>(STORAGE_KEYS.SAVED_PERSONAS);
  return Array.isArray(saved) ? saved.filter((s) => s?.id && s.name && s.persona?.systemPrompt) : [];
}

/** Keeps a copy that later profile changes do not affect. */
export function addSavedPersona(name: string, persona: AgentPersona): SavedPersona[] {
  const next = [...loadSavedPersonas(), { id: generateId(), name: name.trim().slice(0, 40), persona }].slice(-MAX_SAVED_PERSONAS);
  setItem(STORAGE_KEYS.SAVED_PERSONAS, next);
  return next;
}

export function removeSavedPersona(id: string): SavedPersona[] {
  const next = loadSavedPersonas().filter((s) => s.id !== id);
  setItem(STORAGE_KEYS.SAVED_PERSONAS, next);
  clearChatSession(`saved:${id}`);
  return next;
}

/** Answers to a questionnaire that is not finished. */
export function loadAssessmentDraft(key: string): Record<string, number> {
  return getItem<Record<string, Record<string, number>>>(STORAGE_KEYS.ASSESSMENT_DRAFTS)?.[key] ?? {};
}

export function saveAssessmentDraft(key: string, answers: Record<string, number>): void {
  const drafts = getItem<Record<string, Record<string, number>>>(STORAGE_KEYS.ASSESSMENT_DRAFTS) ?? {};
  if (Object.keys(answers).length) drafts[key] = answers;
  else delete drafts[key];
  setItem(STORAGE_KEYS.ASSESSMENT_DRAFTS, drafts);
}

export function saveLLMConfig(config: LLMConfig): void {
  setItem(STORAGE_KEYS.LLM_CONFIG, {
    ...config,
    apiKey: config.apiKey?.trim() || undefined,
    baseURL: config.baseURL?.trim() || undefined,
  });
}

export function loadLLMConfig(): LLMConfig | null {
  return normalizeLLMConfig(getItem<unknown>(STORAGE_KEYS.LLM_CONFIG));
}

function loadChatSessions(): Record<string, ChatMessage[]> {
  return getItem<Record<string, ChatMessage[]>>(STORAGE_KEYS.CHAT_SESSIONS) || {};
}

function saveChatSessions(sessions: Record<string, ChatMessage[]>): void {
  setItem(STORAGE_KEYS.CHAT_SESSIONS, sessions);
}

function migrateLegacyChatHistory(targetId: string): Record<string, ChatMessage[]> {
  const sessions = loadChatSessions();
  if (Object.keys(sessions).length > 0) return sessions;

  const legacyHistory = getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY) || [];
  if (!legacyHistory.length) return sessions;

  const migratedSessions = {
    [targetId]: legacyHistory,
  };
  saveChatSessions(migratedSessions);

  if (typeof window !== 'undefined') {
    localStorage.removeItem(STORAGE_KEYS.CHAT_HISTORY);
  }

  return migratedSessions;
}

export function saveChatSession(targetId: string, messages: ChatMessage[]): void {
  const sessions = loadChatSessions();
  sessions[targetId] = messages;
  saveChatSessions(sessions);
}

export function loadChatSession(targetId: string): ChatMessage[] {
  const sessions = migrateLegacyChatHistory(targetId);
  return sessions[targetId] || [];
}

export function clearChatSession(targetId: string): void {
  const sessions = loadChatSessions();
  delete sessions[targetId];
  saveChatSessions(sessions);
}

export function saveActiveChatTarget(targetId: string): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEYS.ACTIVE_CHAT_TARGET, targetId);
  } catch {
    // Not worth interrupting anyone for.
  }
}

export function loadActiveChatTarget(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEYS.ACTIVE_CHAT_TARGET);
  } catch {
    return null;
  }
}

export function clearActiveChatTarget(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.ACTIVE_CHAT_TARGET);
}

export function exportProfileJSON(profile: UserProfile): string {
  return JSON.stringify(refreshWorldviewInferences(profile), null, 2);
}

export function exportAgentBundleJSON(profile: UserProfile, persona: AgentPersona): string {
  return JSON.stringify(
    {
      profile: refreshWorldviewInferences(profile),
      persona,
      exportedAt: new Date().toISOString(),
    },
    null,
    2
  );
}

export function importProfileJSON(json: string): UserProfile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('That is not a complete PsycheAgent file. Copy the whole export, from the first { to the last }.');
  }
  const normalized = normalizeProfile(parsed);
  if (!normalized) {
    throw new Error('Invalid profile format. Expected a PsycheAgent export or compatible legacy profile.');
  }

  return normalized;
}

export function downloadJSON(data: object | string, filename: string): void {
  const payload = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function downloadText(text: string, filename: string, mimeType = 'text/plain'): void {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Wipe every PsycheAgent localStorage key. Used by the "Clear all my data"
 * control on the Profile page and by the legal/privacy disclosures so we
 * always have a clean way for visitors to remove every trace of their data.
 */
export function clearAllAppData(): void {
  if (typeof window === 'undefined') return;
  const keys = [
    ...Object.values(STORAGE_KEYS),
    // Onboarding and legal-acknowledgment flags live outside STORAGE_KEYS but
    // are still PsycheAgent-owned client-side state.
    'psyche-agent-onboarding-dismissed-v2',
    'psyche-agent-legal-acknowledged-at-v2',
    'psyche-agent-onboarding-dismissed-v1',
    'psyche-agent-demo-code', // Saved by an earlier version.
    'psyche-agent-legal-acknowledged-at-v1',
  ];
  for (const key of keys) {
    try {
      localStorage.removeItem(key);
    } catch {
      // Ignore quota / availability errors; we're tearing things down.
    }
  }
}
