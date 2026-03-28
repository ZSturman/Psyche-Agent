'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  ANTHROPIC_MODELS,
  ChatMessage,
  LLMProvider,
  OPENAI_MODELS,
  UserProfile,
} from '@/types/profile';
import {
  clearChatHistory,
  generateId,
  loadChatHistory,
  loadLLMConfig,
  loadPersona,
  loadProfile,
  saveChatHistory,
  saveLLMConfig,
} from '@/lib/storage';
import { deriveTypeCode } from '@/lib/profile';
import { streamChat, formatMessages } from '@/lib/llm';
import { AgentPersona } from '@/types/profile';

export default function ChatPage() {
  const router = useRouter();
  const [profile] = useState<UserProfile | null>(() => loadProfile());
  const [persona] = useState<AgentPersona | null>(() => loadPersona());
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadChatHistory());
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [provider, setProvider] = useState<LLMProvider>(() => loadLLMConfig()?.provider || 'openai');
  const [model, setModel] = useState(() => loadLLMConfig()?.model || 'gpt-4o-mini');
  const [apiKey, setApiKey] = useState(() => loadLLMConfig()?.apiKey || '');

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingContent]);

  const saveConfig = useCallback(() => {
    saveLLMConfig({ provider, model, apiKey });
  }, [provider, model, apiKey]);

  useEffect(() => {
    if (apiKey) saveConfig();
  }, [provider, model, apiKey, saveConfig]);

  const handleProviderChange = (nextProvider: LLMProvider) => {
    setProvider(nextProvider);
    setModel(nextProvider === 'openai' ? OPENAI_MODELS[0].id : ANTHROPIC_MODELS[0].id);
  };

  const models = provider === 'openai' ? OPENAI_MODELS : ANTHROPIC_MODELS;

  const handleSend = async () => {
    if (!input.trim() || isStreaming || !persona) return;

    if (!apiKey) {
      setError('Please add your API key in settings.');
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
          const finalMessages = [...updatedMessages, assistantMessage];
          setMessages(finalMessages);
          saveChatHistory(finalMessages);
          setStreamingContent('');
          setIsStreaming(false);
        },
        onError: (streamError) => {
          setError(streamError.message);
          setIsStreaming(false);
          setStreamingContent('');
        },
      }, controller.signal);
    } catch (caught) {
      if (caught instanceof Error && caught.name !== 'AbortError') {
        setError(caught.message);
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
      const finalMessages = [...messages, assistantMessage];
      setMessages(finalMessages);
      saveChatHistory(finalMessages);
    }
    setIsStreaming(false);
    setStreamingContent('');
  };

  const handleClear = () => {
    setMessages([]);
    clearChatHistory();
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  if (!persona || !profile) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center max-w-lg">
          <div className="text-5xl mb-4">💬</div>
          <h1 className="mb-2 text-2xl font-bold">No active persona</h1>
          <p className="mb-6 text-muted-foreground">
            Generate an agent first. Because the app now supports partial profiles, you only need one known module to get started.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => router.push('/import')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted transition-colors"
            >
              Import modules
            </button>
            <button
              onClick={() => router.push('/agent')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Open workbench
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = deriveTypeCode(profile);

  return (
    <div className="flex flex-1 flex-col h-[calc(100vh-3.5rem)]">
      <div className="border-b border-border bg-card px-4 py-3 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
            ✦
          </div>
          <div>
            <div className="text-sm font-semibold">PsycheAgent</div>
            <div className="text-xs text-muted-foreground">
              {persona.blueprint.label}
              {' · '}
              Type code: <span className="font-mono text-primary">{typeCode}</span>
              {' · '}
              {provider === 'openai' ? 'OpenAI' : 'Anthropic'} / {model}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleClear}
            className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            Clear
          </button>
          <button
            onClick={() => setShowSettings((current) => !current)}
            className="rounded-lg px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          >
            Settings
          </button>
        </div>
      </div>

      {showSettings ? (
        <div className="border-b border-border bg-muted/50 px-4 py-4 shrink-0">
          <div className="mx-auto max-w-2xl space-y-4">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">Provider</label>
                <select
                  value={provider}
                  onChange={(event) => handleProviderChange(event.target.value as LLMProvider)}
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
                  onChange={(event) => setModel(event.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm focus:border-primary focus:outline-none"
                >
                  {models.map((availableModel) => (
                    <option key={availableModel.id} value={availableModel.id}>
                      {availableModel.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-muted-foreground mb-1 block">API Key</label>
                <input
                  type="password"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                  placeholder={provider === 'openai' ? 'sk-...' : 'sk-ant-...'}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono focus:border-primary focus:outline-none"
                />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Your API key is stored in localStorage on this browser. Treat this device as trusted before saving keys here.
            </p>
          </div>
        </div>
      ) : null}

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto max-w-2xl space-y-6">
          {messages.length === 0 && !isStreaming ? (
            <div className="text-center py-16">
              <div className="text-4xl mb-4">✦</div>
              <h2 className="text-lg font-semibold mb-2">Start a modular-profile conversation</h2>
              <p className="text-sm text-muted-foreground max-w-md mx-auto">
                This agent is currently using the {persona.blueprint.label.toLowerCase()} blueprint. Missing modules only reduce specificity; they do not stop the persona from responding.
              </p>
              <div className="mt-6 flex flex-wrap gap-2 justify-center">
                {[
                  'Give me career paths that fit my profile',
                  'Argue with me from the opposite-agent perspective',
                  'Explain a moral dilemma using my current values profile',
                  'Help me choose between two different work environments',
                ].map((suggestion) => (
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
          ) : null}

          {messages.map((message) => (
            <div key={message.id} className={`flex gap-3 ${message.role === 'user' ? 'justify-end' : ''}`}>
              {message.role === 'assistant' ? (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                  ✦
                </div>
              ) : null}
              <div className={`max-w-[80%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                message.role === 'user' ? 'bg-primary text-primary-foreground' : 'bg-muted'
              }`}>
                <div className="whitespace-pre-wrap">{message.content}</div>
              </div>
            </div>
          ))}

          {isStreaming && streamingContent ? (
            <div className="flex gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-xs font-bold">
                ✦
              </div>
              <div className="max-w-[80%] rounded-2xl bg-muted px-4 py-3 text-sm leading-relaxed">
                <div className="whitespace-pre-wrap">{streamingContent}</div>
                <span className="inline-block w-1.5 h-4 bg-primary/50 animate-pulse ml-0.5" />
              </div>
            </div>
          ) : null}

          {isStreaming && !streamingContent ? (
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
          ) : null}

          <div ref={messagesEndRef} />
        </div>
      </div>

      {error ? (
        <div className="shrink-0 border-t border-destructive/20 bg-destructive/5 px-4 py-2">
          <p className="text-sm text-destructive text-center">{error}</p>
        </div>
      ) : null}

      <div className="shrink-0 border-t border-border bg-card px-4 py-4">
        <div className="mx-auto max-w-2xl flex gap-3">
          <textarea
            value={input}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            rows={1}
            className="flex-1 resize-none rounded-xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20"
            style={{ minHeight: '44px', maxHeight: '120px' }}
            onInput={(event) => {
              const target = event.target as HTMLTextAreaElement;
              target.style.height = 'auto';
              target.style.height = `${Math.min(target.scrollHeight, 120)}px`;
            }}
          />
          {isStreaming ? (
            <button
              onClick={handleStop}
              className="rounded-xl bg-destructive px-5 py-3 text-sm font-semibold text-white hover:opacity-90 transition-opacity shrink-0"
            >
              Stop
            </button>
          ) : (
            <button
              onClick={handleSend}
              disabled={!input.trim()}
              className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity shrink-0"
            >
              Send
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
