'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { loadProfile, loadPersona, savePersona, downloadJSON } from '@/lib/storage';
import { generatePersona, applyOverrides } from '@/lib/transformer';
import { AgentPersona, UnifiedProfile, deriveTypeCode } from '@/types/profile';

const PERSONA_SECTIONS = [
  { key: 'communicationStyle' as const, label: 'Communication Style', icon: '💬' },
  { key: 'toneDescription' as const, label: 'Tone & Personality', icon: '🎭' },
  { key: 'reasoningApproach' as const, label: 'Reasoning Approach', icon: '🧠' },
  { key: 'moralFraming' as const, label: 'Moral Framing', icon: '⚖️' },
  { key: 'behaviorPreferences' as const, label: 'Behavior Preferences', icon: '⚙️' },
];

export default function AgentPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UnifiedProfile | null>(null);
  const [persona, setPersona] = useState<AgentPersona | null>(null);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);

  useEffect(() => {
    const p = loadProfile();
    setProfile(p);
    if (p) {
      const existingPersona = loadPersona();
      if (existingPersona && existingPersona.profileId === p.metadata.id) {
        setPersona(existingPersona);
      } else {
        const newPersona = generatePersona(p);
        setPersona(newPersona);
        savePersona(newPersona);
      }
    }
  }, []);

  if (!profile || !persona) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center">
          <div className="text-5xl mb-4">🤖</div>
          <h1 className="mb-2 text-2xl font-bold">No Agent Generated Yet</h1>
          <p className="mb-6 text-muted-foreground">
            You need a profile first. Take an assessment or import your results.
          </p>
          <div className="flex gap-4 justify-center">
            <button onClick={() => router.push('/assess')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90">
              Take Assessment
            </button>
            <button onClick={() => router.push('/import')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted">
              Import Results
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = deriveTypeCode(profile.personality);

  const handleRegenerate = () => {
    const newPersona = generatePersona(profile);
    setPersona(newPersona);
    savePersona(newPersona);
  };

  const startEditing = (key: string) => {
    const currentValue = persona.userOverrides[key as keyof typeof persona.userOverrides]
      || persona[key as keyof AgentPersona] as string;
    setEditValue(currentValue);
    setEditingSection(key);
  };

  const saveEdit = () => {
    if (!editingSection) return;
    const updated = {
      ...persona,
      userOverrides: {
        ...persona.userOverrides,
        [editingSection]: editValue,
      },
    };
    // Regenerate system prompt with overrides
    updated.systemPrompt = applyOverrides(updated);
    setPersona(updated);
    savePersona(updated);
    setEditingSection(null);
  };

  const resetSection = (key: string) => {
    const updated = {
      ...persona,
      userOverrides: { ...persona.userOverrides },
    };
    delete updated.userOverrides[key as keyof typeof updated.userOverrides];
    updated.systemPrompt = applyOverrides(updated);
    setPersona(updated);
    savePersona(updated);
  };

  const handleExportPrompt = () => {
    const blob = new Blob([persona.systemPrompt], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `psyche-agent-persona-${typeCode.toLowerCase()}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Generate preview sample
  const previewPrompt = `Given your persona, here's how you might respond to "Tell me about climate change":`;

  return (
    <div className="flex flex-1 flex-col px-4 py-8">
      <div className="mx-auto max-w-4xl w-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Your AI Agent Persona</h1>
            <p className="text-muted-foreground">
              Type: <span className="font-mono font-semibold text-primary">{typeCode}</span>
              {' · '}
              Generated from your psychometric profile
            </p>
          </div>
          <div className="flex gap-3">
            <button onClick={handleRegenerate}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors">
              Regenerate
            </button>
            <button onClick={handleExportPrompt}
              className="rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors">
              Export .md
            </button>
            <button onClick={() => router.push('/chat')}
              className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              Start Chatting →
            </button>
          </div>
        </div>

        {/* Persona Sections */}
        <div className="space-y-4 mb-8">
          {PERSONA_SECTIONS.map(({ key, label, icon }) => {
            const hasOverride = !!persona.userOverrides[key as keyof typeof persona.userOverrides];
            const displayValue = persona.userOverrides[key as keyof typeof persona.userOverrides]
              || persona[key as keyof AgentPersona] as string;

            return (
              <div key={key} className="rounded-xl border border-border bg-card p-6">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-semibold flex items-center gap-2">
                    <span>{icon}</span> {label}
                    {hasOverride && (
                      <span className="text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full">customized</span>
                    )}
                  </h3>
                  <div className="flex gap-2">
                    {hasOverride && (
                      <button
                        onClick={() => resetSection(key)}
                        className="text-xs text-muted-foreground hover:text-foreground"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      onClick={() => startEditing(key)}
                      className="text-xs text-primary hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>

                {editingSection === key ? (
                  <div>
                    <textarea
                      value={editValue}
                      onChange={e => setEditValue(e.target.value)}
                      rows={4}
                      className="w-full rounded-lg border border-border bg-background p-3 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-ring/20 resize-y"
                    />
                    <div className="flex gap-2 mt-3">
                      <button onClick={saveEdit}
                        className="rounded-lg bg-primary px-4 py-1.5 text-sm font-medium text-primary-foreground hover:opacity-90">
                        Save
                      </button>
                      <button onClick={() => setEditingSection(null)}
                        className="rounded-lg px-4 py-1.5 text-sm text-muted-foreground hover:text-foreground">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground leading-relaxed">{displayValue}</p>
                )}
              </div>
            );
          })}
        </div>

        {/* System Prompt */}
        <div className="rounded-xl border border-border bg-card p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold">System Prompt</h3>
            <button
              onClick={() => setShowSystemPrompt(!showSystemPrompt)}
              className="text-xs text-primary hover:underline"
            >
              {showSystemPrompt ? 'Hide' : 'Show Full Prompt'}
            </button>
          </div>
          {showSystemPrompt ? (
            <pre className="whitespace-pre-wrap text-xs text-muted-foreground bg-muted rounded-lg p-4 max-h-96 overflow-y-auto font-mono">
              {persona.systemPrompt}
            </pre>
          ) : (
            <p className="text-sm text-muted-foreground">
              The system prompt is the complete instruction sent to the LLM before your conversation. It includes all persona sections above plus safety guardrails. Click &quot;Show Full Prompt&quot; to view.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
