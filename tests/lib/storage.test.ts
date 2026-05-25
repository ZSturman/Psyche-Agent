// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import {
  saveProfile,
  loadProfile,
  saveLLMConfig,
  loadLLMConfig,
  saveChatSession,
  loadChatSession,
  clearChatSession,
  saveActiveChatTarget,
  loadActiveChatTarget,
  clearActiveChatTarget,
  exportProfileJSON,
  importProfileJSON,
} from '@/lib/storage';
import { createEmptyProfile } from '@/lib/profile';
import type { ChatMessage } from '@/types/profile';

beforeEach(() => {
  localStorage.clear();
});

describe('profile round-trip', () => {
  it('saveProfile + loadProfile preserves identity', () => {
    const p = createEmptyProfile('Round-Trip');
    saveProfile(p);
    const loaded = loadProfile();
    expect(loaded?.metadata.id).toBe(p.metadata.id);
    expect(loaded?.metadata.name).toBe('Round-Trip');
  });

  it('loadProfile returns null when nothing is stored', () => {
    expect(loadProfile()).toBeNull();
  });

  it('exportProfileJSON / importProfileJSON round-trip', () => {
    const p = createEmptyProfile('Export Test');
    const json = exportProfileJSON(p);
    const back = importProfileJSON(json);
    expect(back.metadata.name).toBe('Export Test');
    expect(back.metadata.id).toBe(p.metadata.id);
  });

  it('importProfileJSON rejects garbage', () => {
    expect(() => importProfileJSON('{"foo":"bar"}')).toThrow(/Invalid profile/);
  });
});

describe('LLM config round-trip', () => {
  it('saves and loads a valid config', () => {
    saveLLMConfig({ provider: 'groq', model: 'llama-3.1-8b-instant', credentialMode: 'app' });
    const loaded = loadLLMConfig();
    expect(loaded?.provider).toBe('groq');
    expect(loaded?.model).toBe('llama-3.1-8b-instant');
  });

  it('rejects an invalid provider', () => {
    localStorage.setItem(
      'psyche-agent-llm-config',
      JSON.stringify({ provider: 'cohere', model: 'x' })
    );
    expect(loadLLMConfig()).toBeNull();
  });

  it('trims api key on save', () => {
    saveLLMConfig({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      credentialMode: 'user',
      apiKey: '   sk-test   ',
    });
    const loaded = loadLLMConfig();
    expect(loaded?.apiKey).toBe('sk-test');
  });

  it('returns null when nothing stored', () => {
    expect(loadLLMConfig()).toBeNull();
  });

  it('defaults responseStyle to "concise" and debateMode to false', () => {
    saveLLMConfig({ provider: 'groq', model: 'llama-3.1-8b-instant', credentialMode: 'app' });
    const loaded = loadLLMConfig();
    expect(loaded?.responseStyle).toBe('concise');
    expect(loaded?.debateMode).toBe(false);
  });

  it('round-trips responseStyle and debateMode', () => {
    saveLLMConfig({
      provider: 'openai',
      model: 'gpt-4.1-mini',
      credentialMode: 'app',
      responseStyle: 'verbose',
      debateMode: true,
    });
    const loaded = loadLLMConfig();
    expect(loaded?.responseStyle).toBe('verbose');
    expect(loaded?.debateMode).toBe(true);
  });

  it('falls back to defaults when stored behavior fields are invalid', () => {
    localStorage.setItem(
      'psyche-agent-llm-config',
      JSON.stringify({
        provider: 'groq',
        model: 'llama-3.1-8b-instant',
        credentialMode: 'app',
        responseStyle: 'extreme',
        debateMode: 'yes',
      })
    );
    const loaded = loadLLMConfig();
    expect(loaded?.responseStyle).toBe('concise');
    expect(loaded?.debateMode).toBe(false);
  });
});

describe('chat sessions', () => {
  const msgs: ChatMessage[] = [
    { id: '1', role: 'user', content: 'hi', timestamp: new Date().toISOString() },
    { id: '2', role: 'assistant', content: 'hello', timestamp: new Date().toISOString() },
  ];

  it('saveChatSession + loadChatSession round-trip', () => {
    saveChatSession('preset:foo', msgs);
    expect(loadChatSession('preset:foo')).toEqual(msgs);
  });

  it('clearChatSession removes only the targeted session', () => {
    saveChatSession('preset:a', msgs);
    saveChatSession('preset:b', msgs);
    clearChatSession('preset:a');
    expect(loadChatSession('preset:a')).toEqual([]);
    expect(loadChatSession('preset:b')).toEqual(msgs);
  });

  it('returns empty array for unknown target', () => {
    expect(loadChatSession('preset:never')).toEqual([]);
  });

  it('migrates legacy chat history to first-loaded target', () => {
    localStorage.setItem('psyche-agent-chat-history', JSON.stringify(msgs));
    const loaded = loadChatSession('preset:legacy');
    expect(loaded).toEqual(msgs);
    expect(localStorage.getItem('psyche-agent-chat-history')).toBeNull();
  });
});

describe('active chat target', () => {
  it('save/load/clear', () => {
    saveActiveChatTarget('preset:zen');
    expect(loadActiveChatTarget()).toBe('preset:zen');
    clearActiveChatTarget();
    expect(loadActiveChatTarget()).toBeNull();
  });
});
