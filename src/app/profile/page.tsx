'use client';

import { isPublicPreview } from '@/lib/public-preview';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import ClientOnly from '@/components/ui/ClientOnly';
import EvidenceNote from '@/components/assessment/EvidenceNote';
import {
  ASSESSMENT_DEFINITIONS_ARRAY,
  AssessmentFieldRecord,
  UserProfile,
} from '@/types/profile';
import {
  deriveTypeCode,
  describeAssessmentSummary,
  getAssessmentStatusLabel,
  getDimensionDisplay,
  getEffectiveWorldviewValue,
} from '@/lib/profile';
import { buildChatTargetId } from '@/lib/chat-targets';
import { downloadJSON, exportProfileJSON, loadProfile, clearAllAppData, saveActiveChatTarget } from '@/lib/storage';
import { track } from '@/lib/analytics';

function statusBadgeClass(status: AssessmentFieldRecord['provenance']['status']) {
  if (status === 'measured') return 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
  if (status === 'placeholder') return 'bg-amber-500/10 text-amber-800 dark:text-amber-300';
  return 'bg-muted text-muted-foreground';
}

/** What a number means, without making more of it than a few answers can carry. */
function inPlainWords(value: number, left = 'Low', right = 'High'): string {
  const distance = Math.abs(value - 50);
  if (distance < 5) return 'Near the middle. Your answers do not lean either way.';
  const side = value > 50 ? right : left;
  const end = side === 'Low' || side === 'High' ? `${side.toLowerCase()} end` : side;
  return `${distance < 15 ? 'Leans a little' : distance < 35 ? 'Leans' : 'Leans strongly'} towards ${end === side ? side : `the ${end}`}.`;
}

function NumericField({ field, left, right }: { field: AssessmentFieldRecord; left?: string; right?: string }) {
  if (typeof field.value !== 'number') {
    return (
      <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-medium">{field.label}</div>
            <p className="text-xs text-muted-foreground mt-1">{field.description}</p>
          </div>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadgeClass(field.provenance.status)}`}>
            {field.provenance.status}
          </span>
        </div>
        <p className="text-sm text-muted-foreground mt-4">Not provided.</p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-border/70 bg-background/60 p-4">
      <div className="font-medium">{field.label}</div>
      <p className="mt-1 text-sm text-foreground">{inPlainWords(field.value, left, right)}</p>
      <p className="text-xs text-muted-foreground mt-1">{field.description}</p>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span>{left || 'Low'}</span>
          <span className="font-semibold text-foreground">{field.value} of 100</span>
          <span>{right || 'High'}</span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${field.value}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function ProfileDashboard() {
  const router = useRouter();
  const [profile] = useState<UserProfile | null>(() => loadProfile());

  function handleClearData() {
    const ok = window.confirm(
      'This permanently deletes your saved profile, chat history, personas, unfinished questionnaires, API key, and demo access from this browser. Continue?'
    );
    if (!ok) return;
    clearAllAppData();
    void fetch('/api/session', { method: 'DELETE' }).catch(() => {});
    router.replace('/');
    router.refresh();
  }

  if (!profile) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center max-w-lg">
          <div className="text-5xl mb-4">📊</div>
          <h1 className="mb-2 text-2xl font-bold">No results yet</h1>
          <p className="mb-6 text-muted-foreground">
            {isPublicPreview
              ? 'Your results will appear here. Start with a short questionnaire or import scores you already have.'
              : 'You can chat with a ready-made character right away. Answer a short questionnaire, or add scores you already have, to get a character based on you.'}
          </p>
          <div className="flex flex-wrap gap-4 justify-center">
            <button
              onClick={() => router.push(isPublicPreview ? '/assess/personality' : '/')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              {isPublicPreview ? 'Start the personality questionnaire' : 'Open chat'}
            </button>
            <button
              onClick={() => router.push('/import')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted transition-colors"
            >
              {isPublicPreview ? 'Import results' : 'Add data'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = deriveTypeCode(profile);
  const political = getEffectiveWorldviewValue(profile.worldview.political);
  const religious = getEffectiveWorldviewValue(profile.worldview.religious);
  const taken = ASSESSMENT_DEFINITIONS_ARRAY.filter((d) => profile.assessments[d.id].status !== 'missing');
  const notTaken = ASSESSMENT_DEFINITIONS_ARRAY.filter((d) => profile.assessments[d.id].status === 'missing');
  const savedDataActions = (
    <>
      <button
        onClick={() => {
          downloadJSON(exportProfileJSON(profile), `psyche-agent-profile-v2-${profile.metadata.id}.json`);
          track('profile_exported');
        }}
        className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
      >
        Download a copy
      </button>
      <button
        onClick={() => router.push('/import')}
        className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
      >
        Add or change scores
      </button>
      <button
        onClick={handleClearData}
        className="rounded-2xl border border-destructive/40 px-5 py-3 font-medium text-destructive hover:bg-destructive/10 transition-colors"
      >
        Clear all my data
      </button>
    </>
  );

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto max-w-3xl w-full">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            {!isPublicPreview && <p className="text-sm uppercase tracking-[0.25em] text-primary mb-3">Your results</p>}
            <h1 className="text-3xl font-bold sm:text-4xl">{isPublicPreview ? 'Your results' : 'What your answers say'}</h1>
            {isPublicPreview && (
              <div className="mt-4 space-y-3">
                <p className="text-muted-foreground">Use your results as a starting point for a fictional character, then customize its brief.</p>
                <Link href="/agent" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">
                  Build my character
                </Link>
              </div>
            )}
            {/^[EIX][NSX][TFX][JPX]$/.test(typeCode) ? (
              <p className="text-muted-foreground mt-3 text-base sm:text-lg">
                Type code: <span className="font-mono font-semibold text-foreground">{typeCode}</span>.{' '}
                {typeCode.includes('X')
                  ? 'An X means your answers were too close to the middle to pick a letter, which is common.'
                  : 'Each letter is the side your answers leaned to. The scores below say by how much.'}
              </p>
            ) : null}
            <p className="mt-3 text-sm text-muted-foreground">
              Scores describe how you answered some questions. They are not a diagnosis or a prediction, and wellbeing scores are not a mental-health check. If you are struggling, see{' '}
              <Link href="/support" className="underline">where to find support</Link>.
            </p>
            <EvidenceNote about="both" />
          </div>

          {!isPublicPreview && <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                saveActiveChatTarget(buildChatTargetId('profile', profile.metadata.id));
                router.push('/');
              }}
              className="rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Chat with your character
            </button>
            <button
              onClick={() => router.push('/agent')}
              className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
            >
              Adjust the character
            </button>
            {savedDataActions}
          </div>}
        </div>

        {isPublicPreview && (
          <details className="mt-6 rounded-2xl border border-border bg-card px-4 py-3">
            <summary className="cursor-pointer text-sm font-semibold">Manage saved data</summary>
            <div className="mt-4 flex flex-wrap gap-3 text-sm">{savedDataActions}</div>
          </details>
        )}

        <div className="grid gap-6 mt-8">
          {taken.map((definition) => {
            const assessmentModule = profile.assessments[definition.id];

            return (
              <section key={definition.id} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="max-w-3xl">
                    <div className="flex items-center gap-3 mb-3">
                      <span className="text-3xl">{definition.icon}</span>
                      <div>
                        <h2 className="text-xl font-semibold">{definition.title}</h2>
                        <p className="text-sm text-muted-foreground">{definition.description}</p>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                      <p>{describeAssessmentSummary(assessmentModule)}</p>
                    </div>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadgeClass(assessmentModule.status)}`}>
                    {getAssessmentStatusLabel(assessmentModule.status)}
                  </span>
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {definition.fieldDefinitions.map((fieldDefinition) => {
                    const field = assessmentModule.fields[fieldDefinition.key];
                    if (fieldDefinition.kind === 'number') {
                      const direction = getDimensionDisplay(assessmentModule, fieldDefinition.key);
                      return (
                        <NumericField
                          key={fieldDefinition.key}
                          field={field}
                          left={direction.left}
                          right={direction.right}
                        />
                      );
                    }

                    return (
                      <div key={fieldDefinition.key} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="font-medium">{field.label}</div>
                            <p className="text-xs text-muted-foreground mt-1">{field.description}</p>
                          </div>
                          <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadgeClass(field.provenance.status)}`}>
                            {field.provenance.status}
                          </span>
                        </div>
                        <div className="mt-4 text-sm text-muted-foreground">
                          {Array.isArray(field.value)
                            ? field.value.length ? field.value.join(', ') : 'Not provided.'
                            : typeof field.value === 'string'
                            ? field.value || 'Not provided.'
                            : 'Not provided.'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-xl font-semibold mb-2">Political and religious views</h2>
          <p className="text-sm text-muted-foreground mb-5">
            Only views you state yourself are used in prompts. Suggestions come from weak patterns in group surveys, are often wrong for one person, and are never sent anywhere.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {([
              ['Political worldview', political],
              ['Religious worldview', religious],
            ] as const).map(([label, signal]) => (
              <div key={label} className="rounded-2xl border border-border/70 bg-background/60 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div className="font-medium">{label}</div>
                  <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                    signal.source === 'manual'
                      ? 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                      : signal.source === 'inferred'
                      ? 'bg-sky-500/10 text-sky-800 dark:text-sky-300'
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    {signal.source === 'manual' ? 'stated by you' : signal.source === 'inferred' ? 'suggestion, not used' : 'not stated'}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground mt-3">
                  {signal.value ?? 'Not stated'}
                </p>
                {signal.reason ? (
                  <p className="text-xs text-muted-foreground mt-2">{signal.reason}</p>
                ) : null}
              </div>
            ))}
          </div>
        </section>

        {notTaken.length ? (
          <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
            <h2 className="text-xl font-semibold mb-2">Not added</h2>
            <p className="text-sm text-muted-foreground">
              None of these is needed. The app leaves them blank and does not guess.
            </p>
            <ul className="mt-4 space-y-3 text-sm">
              {notTaken.map((definition) => {
                const href = { personality16: '/assess/personality', moralFoundations: '/assess/moral' }[definition.id as string];
                return (
                  <li key={definition.id} className="flex items-start justify-between gap-4">
                    <span>
                      <span className="font-medium">{definition.title}</span>
                      <span className="block text-xs text-muted-foreground">{definition.description}</span>
                    </span>
                    <Link href={href ?? '/import'} className="shrink-0 py-1 underline">
                      {href ? 'Answer questions' : 'Enter scores'}
                      <span className="sr-only"> for {definition.title}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </div>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <ClientOnly>
      <ProfileDashboard />
    </ClientOnly>
  );
}
