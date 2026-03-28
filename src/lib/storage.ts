import { ensureProfile, refreshWorldviewInferences } from '@/lib/profile';
import { AgentPersona, ChatMessage, LLMConfig, UserProfile } from '@/types/profile';

const STORAGE_KEYS = {
  PROFILE: 'psyche-agent-profile',
  PERSONA: 'psyche-agent-persona',
  LLM_CONFIG: 'psyche-agent-llm-config',
  CHAT_HISTORY: 'psyche-agent-chat-history',
  PROFILE_HISTORY: 'psyche-agent-profile-history',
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
  localStorage.setItem(key, JSON.stringify(value));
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

export function loadPersona(): AgentPersona | null {
  return getItem<AgentPersona>(STORAGE_KEYS.PERSONA);
}

export function saveLLMConfig(config: LLMConfig): void {
  setItem(STORAGE_KEYS.LLM_CONFIG, config);
}

export function loadLLMConfig(): LLMConfig | null {
  return getItem<LLMConfig>(STORAGE_KEYS.LLM_CONFIG);
}

export function saveChatHistory(messages: ChatMessage[]): void {
  setItem(STORAGE_KEYS.CHAT_HISTORY, messages);
}

export function loadChatHistory(): ChatMessage[] {
  return getItem<ChatMessage[]>(STORAGE_KEYS.CHAT_HISTORY) || [];
}

export function clearChatHistory(): void {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEYS.CHAT_HISTORY);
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
  const parsed = JSON.parse(json);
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
