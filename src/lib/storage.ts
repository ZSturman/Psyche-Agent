import { UnifiedProfile, AgentPersona, LLMConfig, ChatMessage } from '@/types/profile';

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
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function setItem<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(key, JSON.stringify(value));
}

// Profile
export function saveProfile(profile: UnifiedProfile): void {
  setItem(STORAGE_KEYS.PROFILE, profile);
  // Also save to history
  const history = getProfileHistory();
  const idx = history.findIndex(p => p.metadata.id === profile.metadata.id);
  if (idx >= 0) {
    history[idx] = profile;
  } else {
    history.unshift(profile);
  }
  // Keep last 10
  setItem(STORAGE_KEYS.PROFILE_HISTORY, history.slice(0, 10));
}

export function loadProfile(): UnifiedProfile | null {
  return getItem<UnifiedProfile>(STORAGE_KEYS.PROFILE);
}

export function getProfileHistory(): UnifiedProfile[] {
  return getItem<UnifiedProfile[]>(STORAGE_KEYS.PROFILE_HISTORY) || [];
}

// Persona
export function savePersona(persona: AgentPersona): void {
  setItem(STORAGE_KEYS.PERSONA, persona);
}

export function loadPersona(): AgentPersona | null {
  return getItem<AgentPersona>(STORAGE_KEYS.PERSONA);
}

// LLM Config
export function saveLLMConfig(config: LLMConfig): void {
  setItem(STORAGE_KEYS.LLM_CONFIG, config);
}

export function loadLLMConfig(): LLMConfig | null {
  return getItem<LLMConfig>(STORAGE_KEYS.LLM_CONFIG);
}

// Chat History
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

// Export / Import
export function exportProfileJSON(profile: UnifiedProfile): string {
  return JSON.stringify(profile, null, 2);
}

export function importProfileJSON(json: string): UnifiedProfile {
  const parsed = JSON.parse(json);
  // Basic schema validation
  if (!parsed.personality || !parsed.moral || !parsed.metadata) {
    throw new Error('Invalid profile format: missing personality, moral, or metadata fields');
  }
  const requiredPersonality = ['extraversion', 'intuition', 'thinking', 'judging', 'assertive'];
  const requiredMoral = ['care', 'fairness', 'loyalty', 'authority', 'sanctity', 'liberty'];
  for (const key of requiredPersonality) {
    if (typeof parsed.personality[key] !== 'number') {
      throw new Error(`Invalid profile: missing or non-numeric personality.${key}`);
    }
  }
  for (const key of requiredMoral) {
    if (typeof parsed.moral[key] !== 'number') {
      throw new Error(`Invalid profile: missing or non-numeric moral.${key}`);
    }
  }
  return parsed as UnifiedProfile;
}

export function downloadJSON(data: object, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function generateId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}
