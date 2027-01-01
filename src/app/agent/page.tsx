'use client';

import { isPublicPreview } from '@/lib/public-preview';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import ClientOnly from '@/components/ui/ClientOnly';
import DraftField from '@/components/ui/DraftField';
import {
  ASSESSMENT_DEFINITIONS,
  AgentBlueprint,
  AgentFilterConfig,
  AgentPersona,
  AgentPersonaSectionKey,
  PRESET_AGENT_DEFINITIONS,
  UserProfile,
} from '@/types/profile';
import {
  buildDefaultBlueprint,
  buildPresetBlueprint,
  generatePersona,
  applyOverrides,
  refreshPersona,
  blueprintName,
} from '@/lib/transformer';
import {
  getAvailableAssessmentIds,
} from '@/lib/profile';
import {
  downloadJSON,
  downloadText,
  exportAgentBundleJSON,
  addSavedPersona,
  loadPersona,
  loadProfile,
  loadSavedPersonas,
  MAX_SAVED_PERSONAS,
  removeSavedPersona,
  saveActiveChatTarget,
  savePersona,
} from '@/lib/storage';
import { buildChatTargetId } from '@/lib/chat-targets';
import { track } from '@/lib/analytics';

const PERSONA_SECTIONS: { key: AgentPersonaSectionKey; label: string; icon: string }[] = [
  { key: 'communicationStyle', label: 'Communication Style', icon: '💬' },
  { key: 'toneDescription', label: 'Tone & Personality', icon: '🎛️' },
  { key: 'reasoningApproach', label: 'Reasoning Approach', icon: '🧠' },
  { key: 'moralFraming', label: 'Moral Framing', icon: '⚖️' },
  { key: 'strengthsAndInterests', label: 'Strengths & Interests', icon: '🌟' },
  { key: 'relationalAndWellbeing', label: 'Relational & Wellbeing', icon: '🌿' },
  { key: 'behaviorPreferences', label: 'Behavior Preferences', icon: '⚙️' },
];

const MODES: Record<AgentBlueprint['mode'], { name: string; help: string }> = {
  self: { name: 'Like me', help: 'Talks from the same traits and values as your answers.' },
  opposite: { name: 'My opposite', help: 'Leans the other way wherever your answers leaned.' },
  preset: { name: 'Ready-made', help: 'A character with its own views. Your answers are not used.' },
  custom: { name: 'Custom', help: 'Choose where it agrees with you and where it differs.' },
};

/** "a, b, and c" */
const listOf = (items: string[]) => new Intl.ListFormat('en', { type: 'conjunction' }).format(items);

function toCommaList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function AgentWorkbench() {
  const router = useRouter();
  const [profile] = useState<UserProfile | null>(() => loadProfile());
  const [persona, setPersona] = useState<AgentPersona | null>(() => {
    const currentProfile = loadProfile();
    if (!currentProfile) return null;

    return loadPersona(currentProfile) ?? generatePersona(currentProfile, buildDefaultBlueprint(currentProfile));
  });
  const [savedCopies, setSavedCopies] = useState(() => loadSavedPersonas());
  const [copyName, setCopyName] = useState('');
  const [editingSection, setEditingSection] = useState<AgentPersonaSectionKey | null>(null);
  const [editValue, setEditValue] = useState('');
  const [showSystemPrompt, setShowSystemPrompt] = useState(false);

  useEffect(() => {
    if (persona) savePersona(persona);
  }, [persona]);

  const availableAssessments = useMemo(
    () => (profile ? getAvailableAssessmentIds(profile) : []),
    [profile]
  );

  if (!profile || !persona) {
    return (
      <div className="flex flex-1 flex-col px-4 py-12">
        <div className="mx-auto w-full max-w-3xl">
          <div className="text-center">
            <div className="mb-3 text-5xl">🛠️</div>
            <h1 className="mb-2 text-2xl font-bold sm:text-3xl">{isPublicPreview ? 'Start your character' : 'Build your own persona'}</h1>
            <p className="mx-auto max-w-xl text-muted-foreground">
              {isPublicPreview ? 'Start with a questionnaire or import existing scores. Your data stays on this device.' : 'Three ways to get there. Pick whichever fits — your data stays on this device.'}
            </p>
          </div>

          <div className={`mt-8 grid gap-4 ${isPublicPreview ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
            <button
              onClick={() => router.push(isPublicPreview ? '/assess/personality' : '/assess')}
              className="rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="mb-3 text-2xl">📝</div>
              <div className="font-semibold">{isPublicPreview ? 'Start the personality questionnaire' : 'Take a quick assessment'}</div>
              <p className="mt-2 text-sm text-muted-foreground">
                {isPublicPreview ? '25 questions · About 5 minutes' : 'Short in-app questionnaires for 16-type personality and Moral Foundations.'}
              </p>
            </button>
            <button
              onClick={() => router.push('/import')}
              className="rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="mb-3 text-2xl">📥</div>
              <div className="font-semibold">Import existing results</div>
              <p className="mt-2 text-sm text-muted-foreground">
                Paste Big Five, HEXACO, RIASEC, or other scores you already have.
              </p>
            </button>
            {!isPublicPreview && <button
              onClick={() => router.push('/')}
              className="rounded-2xl border border-border bg-card p-5 text-left transition-colors hover:border-primary/40 hover:bg-muted/40"
            >
              <div className="mb-3 text-2xl">🎭</div>
              <div className="font-semibold">Use a ready-made character</div>
              <p className="mt-2 text-sm text-muted-foreground">
                Skip this and chat with one of the characters on the home page.
              </p>
            </button>}
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            {isPublicPreview ? 'Your results give you a character brief you can edit here.' : 'Once you have some scores, you can shape your character here.'}
          </p>
        </div>
      </div>
    );
  }

  const regenerate = (nextBlueprint: AgentBlueprint) => {
    // Sections edited by hand are kept; "Discard my edits" is the way to drop them.
    const regenerated = refreshPersona(profile, { ...persona, blueprint: nextBlueprint });
    setPersona(regenerated);
    savePersona(regenerated);
    track('persona_generated', { mode: nextBlueprint.mode });
  };

  const updateBlueprint = (recipe: (current: AgentBlueprint) => AgentBlueprint) => {
    const nextBlueprint = recipe(persona.blueprint);
    regenerate(nextBlueprint);
  };

  const updateFilters = (updates: Partial<AgentFilterConfig>) => {
    updateBlueprint((current) => ({
      ...current,
      mode: current.mode === 'self' ? 'custom' : current.mode,
      label: current.mode === 'self' ? 'Custom Agent' : current.label,
      filters: {
        ...current.filters,
        ...updates,
      },
    }));
  };

  const discardEdits = () => {
    const plain = generatePersona(profile, persona.blueprint);
    setPersona(plain);
    savePersona(plain);
    setEditingSection(null);
  };

  const saveCopy = () => {
    if (!copyName.trim()) return;
    setSavedCopies(addSavedPersona(copyName, persona));
    setCopyName('');
  };

  const startEditing = (key: AgentPersonaSectionKey) => {
    setEditValue(persona.userOverrides[key] || persona[key]);
    setEditingSection(key);
  };

  const saveEdit = () => {
    if (!editingSection) return;
    const updated: AgentPersona = {
      ...persona,
      userOverrides: {
        ...persona.userOverrides,
        [editingSection]: editValue,
      },
    };
    updated.systemPrompt = applyOverrides(updated);
    setPersona(updated);
    savePersona(updated);
    setEditingSection(null);
  };

  const resetSection = (key: AgentPersonaSectionKey) => {
    const updated: AgentPersona = {
      ...persona,
      userOverrides: { ...persona.userOverrides },
    };
    delete updated.userOverrides[key];
    updated.systemPrompt = applyOverrides(updated);
    setPersona(updated);
    savePersona(updated);
  };

  const handleModeChange = (mode: AgentBlueprint['mode']) => {
    if (mode === 'self') {
      regenerate(buildDefaultBlueprint(profile));
      return;
    }

    if (mode === 'preset') {
      const preset = PRESET_AGENT_DEFINITIONS[0];
      regenerate(buildPresetBlueprint(preset.id));
      return;
    }

    if (mode === 'opposite') {
      regenerate({
        ...buildDefaultBlueprint(profile),
        mode: 'opposite',
        label: 'Opposite Agent',
        oppositeIntensity: persona.blueprint.oppositeIntensity,
        notes: ['Contrasts only known dimensions.', 'Leaves missing modules untouched.'],
      });
      return;
    }

    regenerate({
      ...buildDefaultBlueprint(profile),
      mode: 'custom',
      label: 'Custom Agent',
      oppositeIntensity: persona.blueprint.oppositeIntensity,
      filters: { ...persona.blueprint.filters },
      notes: ['Custom tuning applies only to known dimensions and views you have stated.'],
    });
  };

  const politicalSignal = profile.worldview.political.manualValue;
  const religiousSignal = profile.worldview.religious.manualValue;
  const SupportingPanel = isPublicPreview ? 'details' : 'section';

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto max-w-3xl w-full">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            {!isPublicPreview && <p className="text-sm uppercase tracking-[0.25em] text-primary mb-3">Your character</p>}
            <h1 className="text-3xl font-bold sm:text-4xl">{isPublicPreview ? 'Customize your character' : 'Shape how it talks'}</h1>
            <p className="text-muted-foreground mt-3 text-base sm:text-lg">
              {isPublicPreview
                ? 'Choose a starting point, then edit any part of the brief to change how this character speaks, thinks, or makes decisions.'
                : `This character is made from your scores for ${listOf(availableAssessments.map((id) => ASSESSMENT_DEFINITIONS[id].title))}. Change anything below, then chat with it.`}
            </p>
          </div>

          {!isPublicPreview && <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                saveActiveChatTarget(buildChatTargetId('profile', profile.metadata.id));
                router.push('/');
              }}
              className="rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Chat with it
            </button>
          </div>}
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="mb-1 text-xl font-semibold">Start from</h2>
          <p className="mb-4 text-sm text-muted-foreground">{MODES[persona.blueprint.mode].help}</p>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(MODES) as AgentBlueprint['mode'][]).map((mode) => (
              <button
                key={mode}
                aria-pressed={persona.blueprint.mode === mode}
                onClick={() => handleModeChange(mode)}
                className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                  persona.blueprint.mode === mode
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border hover:bg-muted'
                }`}
              >
                {MODES[mode].name}
              </button>
            ))}
          </div>

          {persona.blueprint.mode === 'preset' ? (
            <div className="mt-5 grid gap-4 lg:grid-cols-2">
              {PRESET_AGENT_DEFINITIONS.map((preset) => (
                <button
                  key={preset.id}
                  onClick={() => regenerate(buildPresetBlueprint(preset.id))}
                  className={`rounded-2xl border p-5 text-left transition-colors ${
                    persona.blueprint.presetId === preset.id
                      ? 'border-primary bg-primary/5'
                      : 'border-border hover:border-primary/40'
                  }`}
                >
                  <div className="font-semibold">{preset.label}</div>
                  <p className="text-sm text-muted-foreground mt-2">{preset.description}</p>
                  <p className="text-xs text-muted-foreground mt-3">Coverage: {preset.coverage.join(', ')}</p>
                </button>
              ))}
            </div>
          ) : null}

          {(persona.blueprint.mode === 'opposite' || persona.blueprint.mode === 'custom') ? (
            <div className="mt-5 grid gap-5 xl:grid-cols-[0.8fr_1.2fr]">
              <div className="rounded-2xl border border-border/70 bg-background/60 p-5">
                <div className="font-semibold">Opposite intensity</div>
                <p className="text-sm text-muted-foreground mt-2">
                  Higher intensity increases contrast on the dimensions that are actually known. Missing fields are never filled in.
                </p>
                <input
                  type="range"
                  aria-label="Opposite intensity"
                  min={0}
                  max={100}
                  value={persona.blueprint.oppositeIntensity}
                  onChange={(event) => updateBlueprint((current) => ({ ...current, oppositeIntensity: Number(event.target.value) }))}
                  className="w-full mt-5"
                />
                <div className="mt-2 text-sm text-muted-foreground">Current intensity: {persona.blueprint.oppositeIntensity}</div>
              </div>

              {persona.blueprint.mode === 'custom' ? (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Personality orientation</div>
                    <select
                      aria-label="Personality orientation"
                      value={persona.blueprint.filters.personalityOrientation}
                      onChange={(event) => updateFilters({ personalityOrientation: event.target.value as AgentFilterConfig['personalityOrientation'] })}
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="any">Any</option>
                      <option value="align">Align</option>
                      <option value="oppose">Oppose</option>
                    </select>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Moral orientation</div>
                    <select
                      aria-label="Moral orientation"
                      value={persona.blueprint.filters.moralOrientation}
                      onChange={(event) => updateFilters({ moralOrientation: event.target.value as AgentFilterConfig['moralOrientation'] })}
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    >
                      <option value="any">Any</option>
                      <option value="align">Align</option>
                      <option value="oppose">Oppose</option>
                    </select>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Political difference</div>
                    <select
                      aria-label="Political difference"
                      value={persona.blueprint.filters.politicalDifference}
                      disabled={!politicalSignal}
                      onChange={(event) => updateFilters({ politicalDifference: event.target.value as AgentFilterConfig['politicalDifference'] })}
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                    >
                      <option value="any">Any</option>
                      <option value="similar">Stay closer</option>
                      <option value="different">Deliberately different</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-2">{politicalSignal ?? 'Enter your own political view on the Import page to use this.'}</p>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Religious difference</div>
                    <select
                      aria-label="Religious difference"
                      value={persona.blueprint.filters.religiousDifference}
                      disabled={!religiousSignal}
                      onChange={(event) => updateFilters({ religiousDifference: event.target.value as AgentFilterConfig['religiousDifference'] })}
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none disabled:opacity-50"
                    >
                      <option value="any">Any</option>
                      <option value="similar">Stay closer</option>
                      <option value="different">Deliberately different</option>
                    </select>
                    <p className="text-xs text-muted-foreground mt-2">{religiousSignal ?? 'Enter your own religious view on the Import page to use this.'}</p>
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Strengths emphasis</div>
                    <DraftField
                      label="Strengths emphasis"
                      value={persona.blueprint.filters.preferredStrengths}
                      onChange={(text) => updateFilters({ preferredStrengths: toCommaList(text) })}
                      placeholder="Curiosity, Perspective, Humor"
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Interests emphasis</div>
                    <DraftField
                      label="Interests emphasis"
                      value={persona.blueprint.filters.preferredInterests}
                      onChange={(text) => updateFilters({ preferredInterests: toCommaList(text) })}
                      placeholder="Investigative, Artistic, Social"
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Attachment tendency</div>
                    <input
                      aria-label="Attachment tendency"
                      type="text"
                      value={persona.blueprint.filters.attachmentPreference}
                      onChange={(event) => updateFilters({ attachmentPreference: event.target.value })}
                      placeholder="Secure, Anxious, Avoidant"
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>

                  <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
                    <div className="font-medium mb-2">Wellbeing style</div>
                    <input
                      aria-label="Wellbeing style"
                      type="text"
                      value={persona.blueprint.filters.wellbeingPreference}
                      onChange={(event) => updateFilters({ wellbeingPreference: event.target.value })}
                      placeholder="High meaning, autonomy-first, accomplishment-driven"
                      className="w-full rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
                    />
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </section>

        <SupportingPanel className={`border border-border bg-card ${isPublicPreview ? 'mt-3 rounded-2xl p-4' : 'mt-8 rounded-3xl p-6 shadow-sm'}`}>
          {isPublicPreview
            ? <summary className="cursor-pointer text-sm font-semibold">Save or view named copies</summary>
            : <h2 className="text-xl font-semibold mb-2">Your saved personas</h2>}
          <p className={`text-sm text-muted-foreground ${isPublicPreview ? 'mt-3' : ''}`}>
            Keep a copy of this persona under its own name, then change the settings and save another. {!isPublicPreview && 'Each one appears in chat with its own conversation. '}A copy stays as it is when your profile changes.
          </p>
          <form
            className="mt-4 flex flex-wrap gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              saveCopy();
            }}
          >
            <input
              aria-label="Name for this persona"
              value={copyName}
              onChange={(event) => setCopyName(event.target.value)}
              maxLength={40}
              placeholder="For example: My opposite"
              className="min-w-0 flex-1 basis-56 rounded-2xl border border-border bg-background px-4 py-3 text-sm focus:border-primary focus:outline-none"
            />
            <button
              type="submit"
              disabled={!copyName.trim() || savedCopies.length >= MAX_SAVED_PERSONAS}
              className="rounded-2xl border border-border px-5 py-3 text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50"
            >
              Save as a separate persona
            </button>
          </form>
          {savedCopies.length >= MAX_SAVED_PERSONAS ? (
            <p className="mt-2 text-xs text-muted-foreground">You have {MAX_SAVED_PERSONAS}, which is the most this browser keeps. Delete one to save another.</p>
          ) : null}
          {savedCopies.length ? (
            <ul className="mt-4 space-y-2">
              {savedCopies.map((copy) => (
                <li key={copy.id} className="flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-background/60 px-4 py-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium">{copy.name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">{blueprintName(copy.persona.blueprint.label)}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setSavedCopies(removeSavedPersona(copy.id))}
                    className="shrink-0 rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    Delete<span className="sr-only"> {copy.name} and its conversation</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </SupportingPanel>

        <SupportingPanel className={`border border-border bg-card ${isPublicPreview ? 'mt-3 rounded-2xl p-4' : 'mt-8 rounded-3xl p-6 shadow-sm'}`}>
          {isPublicPreview
            ? <summary className="cursor-pointer text-sm font-semibold">See which results shaped this character</summary>
            : <h2 className="text-xl font-semibold mb-2">What it is based on</h2>}
          <p className={`text-sm text-muted-foreground ${isPublicPreview ? 'mt-3' : ''}`}>
            {persona.contributingFields.length ? 'Only these scores shape it. Anything you did not add or state is left out, not guessed.' : 'Its own invented views. None of your scores are used.'}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {persona.contributingFields.map((field) => (
              <span key={field} className="rounded-full bg-muted px-3 py-1.5 text-xs text-muted-foreground">
                {field}
              </span>
            ))}
          </div>
        </SupportingPanel>

        {Object.keys(persona.userOverrides).length ? (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4 text-sm">
            <span>Sections marked “customized” keep your wording when anything else changes.</span>
            <button type="button" onClick={discardEdits} className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted">
              Discard my edits
            </button>
          </div>
        ) : null}

        <div className="space-y-4 mt-8">
          {isPublicPreview && <h2 className="text-xl font-semibold">Character brief</h2>}
          {PERSONA_SECTIONS.map(({ key, label, icon }) => {
            const hasOverride = Boolean(persona.userOverrides[key]);
            const displayValue = persona.userOverrides[key] || persona[key];

            return (
              <section key={key} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="font-semibold flex items-center gap-2">
                      {!isPublicPreview && <span>{icon}</span>}
                      {label}
                      {hasOverride ? (
                        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] text-primary">customized</span>
                      ) : null}
                    </h3>
                  </div>
                  <div className="flex gap-2">
                    {hasOverride ? (
                      <button
                        onClick={() => resetSection(key)}
                        className="rounded-full px-3 py-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                      >
                        Reset
                      </button>
                    ) : null}
                    <button
                      onClick={() => startEditing(key)}
                      className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted transition-colors"
                    >
                      Edit<span className="sr-only"> {label}</span>
                    </button>
                  </div>
                </div>

                {editingSection === key ? (
                  <div className="mt-4">
                    <textarea
                      aria-label={label}
                      value={editValue}
                      onChange={(event) => setEditValue(event.target.value)}
                      rows={5}
                      className="w-full rounded-2xl border border-border bg-background p-4 text-sm focus:border-primary focus:outline-none resize-y"
                    />
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={saveEdit}
                        className="rounded-2xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setEditingSection(null)}
                        className="rounded-2xl px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground leading-relaxed mt-4">{displayValue}</p>
                )}
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-xl font-semibold">Full instructions</h2>
            <button
              onClick={() => setShowSystemPrompt((current) => !current)}
              className="rounded-full border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
            >
              {showSystemPrompt ? 'Hide prompt' : 'Show prompt'}
            </button>
          </div>
          {showSystemPrompt ? (
            <pre className="mt-4 max-h-[32rem] overflow-y-auto whitespace-pre-wrap rounded-2xl bg-muted p-4 text-xs text-muted-foreground">
              {persona.systemPrompt}
            </pre>
          ) : (
            <p className="text-sm text-muted-foreground mt-4">
              This is what the AI is told about the character: your scores, any views you stated yourself, and your choices above.
            </p>
          )}
          <div className="mt-5 flex flex-wrap gap-3">
            <button
              onClick={() => regenerate(persona.blueprint)}
              className="rounded-2xl border border-border px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              Regenerate
            </button>
            <button
              onClick={() => downloadText(persona.systemPrompt, `psyche-agent-prompt-${profile.metadata.id}.md`, 'text/markdown')}
              className="rounded-2xl border border-border px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              Download instructions
            </button>
            <button
              onClick={() => downloadJSON(exportAgentBundleJSON(profile, persona), `psyche-agent-bundle-${profile.metadata.id}.json`)}
              className="rounded-2xl border border-border px-5 py-3 text-sm font-medium hover:bg-muted transition-colors"
            >
              Download everything (JSON)
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AgentPage() {
  return (
    <ClientOnly>
      <AgentWorkbench />
    </ClientOnly>
  );
}
