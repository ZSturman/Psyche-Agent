'use client';

import { useMemo, useState } from 'react';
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
  getProfileCompletionSummary,
} from '@/lib/profile';
import { downloadJSON, exportProfileJSON, loadProfile, clearAllAppData } from '@/lib/storage';
import { track } from '@/lib/analytics';

function statusBadgeClass(status: AssessmentFieldRecord['provenance']['status']) {
  if (status === 'measured') return 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
  if (status === 'placeholder') return 'bg-amber-500/10 text-amber-800 dark:text-amber-300';
  return 'bg-muted text-muted-foreground';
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
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-medium">{field.label}</div>
          <p className="text-xs text-muted-foreground mt-1">{field.description}</p>
        </div>
        <span className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${statusBadgeClass(field.provenance.status)}`}>
          {field.provenance.status}
        </span>
      </div>
      <div className="mt-4">
        <div className="flex items-center justify-between text-xs text-muted-foreground mb-2">
          <span>{left || 'Low'}</span>
          <span className="font-semibold text-foreground">{field.value}</span>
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

  const summary = useMemo(() => (
    profile ? getProfileCompletionSummary(profile) : { measured: 0, placeholder: 0, missing: 0 }
  ), [profile]);

  if (!profile) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="text-center max-w-lg">
          <div className="text-5xl mb-4">📊</div>
          <h1 className="mb-2 text-2xl font-bold">No modular profile yet</h1>
          <p className="mb-6 text-muted-foreground">
            Start with premade chat whenever you want. Add assessments or manual data later if you want a saved persona that reflects your own profile more closely.
          </p>
          <div className="flex gap-4 justify-center">
            <button
              onClick={() => router.push('/')}
              className="rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Open chat
            </button>
            <button
              onClick={() => router.push('/import')}
              className="rounded-xl border border-border px-6 py-3 font-semibold hover:bg-muted transition-colors"
            >
              Add data
            </button>
          </div>
        </div>
      </div>
    );
  }

  const typeCode = deriveTypeCode(profile);
  const political = getEffectiveWorldviewValue(profile.worldview.political);
  const religious = getEffectiveWorldviewValue(profile.worldview.religious);

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto max-w-3xl w-full">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm uppercase tracking-[0.25em] text-primary mb-3">Profile Dashboard</p>
            <h1 className="text-3xl font-bold sm:text-4xl">Your answers, kept apart from guesses</h1>
            <p className="text-muted-foreground mt-3 text-base sm:text-lg">
              Type code: <span className="font-mono font-semibold text-foreground">{typeCode}</span>. This dashboard shows every supported module without fabricating the ones you have not taken.
            </p>
            <p className="mt-3 text-sm text-muted-foreground">
              Scores describe how you answered some questions. They are not a diagnosis or a prediction, and wellbeing scores are not a mental-health check. If you are struggling, see{' '}
              <Link href="/support" className="underline">where to find support</Link>.
            </p>
            <EvidenceNote about="both" />
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              onClick={() => {
                downloadJSON(exportProfileJSON(profile), `psyche-agent-profile-v2-${profile.metadata.id}.json`);
                track('profile_exported');
              }}
              className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
            >
              Export JSON
            </button>
            <button
              onClick={() => router.push('/import')}
              className="rounded-2xl border border-border px-5 py-3 font-medium hover:bg-muted transition-colors"
            >
              Add data
            </button>
            <button
              onClick={() => router.push('/agent')}
              className="rounded-2xl bg-primary px-6 py-3 font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Build agent
            </button>
            <button
              onClick={handleClearData}
              className="rounded-2xl border border-destructive/40 px-5 py-3 font-medium text-destructive hover:bg-destructive/10 transition-colors"
            >
              Clear all my data
            </button>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3 mt-8">
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="text-sm text-muted-foreground mb-1">Measured modules</div>
            <div className="text-3xl font-bold">{summary.measured}</div>
            <p className="text-sm text-muted-foreground mt-2">Scores from your own answers, or that you added yourself.</p>
          </div>
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="text-sm text-muted-foreground mb-1">Default-only modules</div>
            <div className="text-3xl font-bold">{summary.placeholder}</div>
            <p className="text-sm text-muted-foreground mt-2">Useful scaffolds, but not claimed as measured outcomes.</p>
          </div>
          <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
            <div className="text-sm text-muted-foreground mb-1">Not yet taken</div>
            <div className="text-3xl font-bold">{summary.missing}</div>
            <p className="text-sm text-muted-foreground mt-2">Still available to import later without blocking persona generation.</p>
          </div>
        </div>

        <section className="mt-8 rounded-3xl border border-border bg-card p-6 shadow-sm">
          <h2 className="text-xl font-semibold mb-2">Worldview layer</h2>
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

        <div className="grid gap-6 mt-8">
          {ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => {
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
                      <div className="font-medium text-foreground mb-1">{getAssessmentStatusLabel(assessmentModule.status)}</div>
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
