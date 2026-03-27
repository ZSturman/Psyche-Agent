'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChatMessage,
  LLMConfig,
  LLMProvider,
  OPENAI_MODELS,
  ANTHROPIC_MODELS,
  deriveTypeCode,
} from '@/types/profile';
import {
  loadProfile,
  loadPersona,
  loadLLMConfig,
  saveLLMConfig,
  loadChatHistory,
  saveChatHistory,
  clearChatHistory,
  generateId,
} from '@/lib/storage';
import { streamChat, formatMessages } from '@/lib/llm';
import { AgentPersona, UnifiedProfile } from '@/types/profile';

export default function ChatPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UnifiedProfile | null>(null);
  const [persona, setPersona] = useState<AgentPersona | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // LLM Config
  const [provider, setProvider] = useState<LLMProvider>('openai');
  const [model, setModel] = useState('gpt-4o-mini');
  const [apiKey, setApiKey] = useState('');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const p = loadProfile();
    const a = loadPersona();
    setProfile(p);
    setPersona(a);
    setMessages(loadChatHistory());

    const config = loadLLMConfig();
    if (config) {
      setProvider(config.provider);
      setModel(config.model);
      setApiKey(config.apiKey);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const saveConfig = useCallback(() => {
    saveLLMConfig({ provider, model, apiKey });
  }, [provider, model, apiKey]);

  useEffect(() => {
    if (apiKey) saveConfig();
  }, [provider, model, apiKey, saveConfig]);

  const handleProviderChange = (p: LLMProvider) => {
    setProvider(p);
    setModel(p === 'openai' ? OPENAI_MODELS[0].id : ANTHROPIC_MODELS[0].id);
  };

  const models = provider === 'openai' ? OPENAI_MODELS : ANTHROPIC_MODELS;

  const handleSend = async () => {
    if (!input.trim() || isStreaming || !persona) return;

    if (!apiKey) {
      setError('Please add your API key in settings (gear icon).');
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
    setInput('');
    setError(null);
    setIsStreaming(true);
    setStreamingContent('');

    const llmMessages = formatMessages(persona.systemPrompt, updatedMessages);
    const controller = new AbortController();
    abortRef.current = controller;

    let fullContent = '';

    try {
      await streamChat(provider, model, apiKey, llmMessages, {
        onToken: (token) => {
          fullContent += token;
          setStreamingContent(fullContent);
        },
        onDone: () => {
          const assistantMessage: ChatMessage = {
            id: generateId(),
            role: 'assistant',
            content: fullContent,
            timestamp: new Date().toISOString(),
          };
          const final = [...updatedMessages, assistantMessage];
          setMessages(final);
          saveChatHistory(final);
          setStreamingContent('');
          setIsStreaming(false);
        },
        onError: (err) => {
          setError(err.message);
          setIsStreaming(false);
          setStreamingContent('');
        },
      }, controller.signal);
    } catch (err: unknown) {
      if (err instanceof Error && err.name !== 'AbortError') {
        setError(err.message);
      }
      setIsStreaming(false);
      setStreamingContent('');
    }
  };

  const handleStop = () => {
    abortRef.current?.abort();
    if (streamingContent) {
      const assistantMessage: ChatMessage = {
        id: generateId(),
        role: 'assistant',
        content: streamingContent,
        timestamp: new Date().toISOString(),
      };
      const final = [...messages, assistantMessage];
      setMessages(final);
      saveChatHistory(final);
    }
    setIsStreaming(false);
    setStreamingContent('');
  };

  const handleClear = () => {
    setMessages([]);
    clearChatHistory();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  if (!persona) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center">
          <div className="text-5xl mb-4">💬</div>
          <h1 className="mb-2 text-2xl font-bold">No Agent Persona</h1>
          <p className="mb-6 text-muted-foreground">
            Generate an agent persona from your profile first.
          </p>
          <div className="flex gap-4 justify-center">
            <button onClick={() => router.push('/assess')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground">
              Take Assessment
            </button>
            <button onClick={() => router.push('/agent')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted">
              Generate Agent
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = profile ? deriveTypeCode(profile.personality) : '????';

  return (
    <div className="flex flex-1 flex-col h-[calc(100vh-3.5rem)]">
      {/* Chat Header */}
      <div className="border-b border-border bg-card px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
            ✦
          </div>
          <div>
            <div className="text-sm font-semibold">PsycheAgent</div>
            <div className="text-xs text-muted-foreground">
              Persona: <span className="font-mono text-primary">{typeCode}</span>
              {' · '}{provider === 'openai' ? 'OpenAI' : 'Anthropic'} / {model}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleClear}
            className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            Clear
          </button>
          <button onClick={() => setShowSettings(!showSettings)}
            className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            ⚙️ Settings
          </button>
        </div>
      </div>

      {/* Settings Panel */}
      {showSettings && (
        <div className="border-b border-border bg-muted/50 px-4 py-4 shrink-0">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Provider</label>
                <select
                  value={provider}
                  onChange={e => handleProviderChange(e.target.value as LLMProvider)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                >
                  <option value="openai">OpenAI</option>
                  <option value="anthropic">Anthropic</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Model</label>
                <select
                  value={model}
                  onChange={e => setModel(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                >
                  {models.map(m => (
                    <option key={m.id} value={m.id}>{m.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={e => setApiKey(e.target.value)}
                  placeholder={provider === 'openai' ? 'sk-...' : 'sk-ant-...'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono focus:border-primary focus:outline-none"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              ⚠️ Your API key is stored in your browser&apos;s localStorage. Never share it or use it on untrusted devices.
            </p>
          </div>
        </div>
      )}

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {messages.length === 0 && !isStreaming && (
            <div className="text-center py-16">
              <div className="text-4xl mb-4">✦</div>
              <h2 className="text-lg font-semibold mb-2">Start a Conversation</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                Your AI agent is loaded with a persona shaped by your psychometric profile. Try asking a question to see how it communicates.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center">
                {[
                  'Explain quantum computing to me',
                  'What should I consider when changing careers?',
                  'Tell me about the trolley problem',
                  'Help me plan a weekend trip',
                ].map(suggestion => (
                  <button
                    key={suggestion}
                    onClick={() => setInput(suggestion)}
                    className="rounded-full border border-border px-4 py-2 text-xs hover:bg-muted transition-colors"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map(msg => (
            <div key={msg.id} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
              {msg.role === 'assistant' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  ✦
                </div>
              )}
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                msg.role === 'user'
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-muted'
              }`}>
                <div className="whitespace-pre-wrap">{msg.content}</div>
              </div>
            </div>
          ))}

          {isStreaming && streamingContent && (
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                ✦
              </div>
              <div className="max-w-[80%] rounded-2xl bg-muted px-4 py-3 text-sm leading-relaxed">
                <div className="whitespace-pre-wrap">{streamingContent}</div>
                <span className="inline-block w-1.5 h-4 bg-primary/50 animate-pulse ml-0.5" />
              </div>
            </div>
          )}

          {isStreaming && !streamingContent && (
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                ✦
              </div>
              <div className="rounded-2xl bg-muted px-4 py-3">
                <div className="flex gap-1">
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="h-2 w-2 rounded-full bg-muted-foreground/40 animate-bounce" style={{ animationDelay: '300ms' }} />
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="shrink-0 border-t border-destructive/20 bg-destructive/5 px-4 py-2">
          <p className="text-sm text-destructive text-center">{error}</p>
        </div>
      )}

      {/* Input */}
      <div className="shrink-0 border-t border-border bg-card px-4 py-4">
        <div className="mx-auto max-w-2xl flex gap-3">
          <textarea
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
            style={{ minHeight: '44px', maxHeight: '120px' }}
            onInput={e => {
              const target = e.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = Math.min(target.scrollHeight, 120) + 'px';
            }}
          />
          {isStreaming ? (
            <button onClick={handleStop}
              className="rounded-xl bg-destructive px-5 py-3 text-sm font-semibold text-white hover:opacity-90 transition-opacity shrink-0">
              Stop
            </button>
          ) : (
            <button onClick={handleSend}
              disabled={!input.trim()}
              className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0">
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
