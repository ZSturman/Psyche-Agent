'use client';

import Link from 'next/link';
import { ArrowUpRight, FilePenLine } from 'lucide-react';
import ClientOnly from '@/components/ui/ClientOnly';
import { useState } from 'react';
import {
  ASSESSMENT_DEFINITIONS_ARRAY,
  UserProfile,
} from '@/types/profile';
import {
  createEmptyProfile,
  describeAssessmentSummary,
  getAssessmentStatusLabel,
} from '@/lib/profile';
import { loadProfile } from '@/lib/storage';
import { isPublicPreview } from '@/lib/public-preview';

const QUESTIONNAIRES = [
  {
    title: 'Personality',
    description: 'What feels natural when you make decisions, spend time with people, or organize your day?',
    href: '/assess/personality',
    short: '25 questions · About 5 minutes',
    full: '75 questions',
  },
  {
    title: 'Values',
    description: 'What matters most to you when you think about fairness, care, freedom, and loyalty?',
    href: '/assess/moral',
    short: '18 questions · About 4 minutes',
    full: '36 questions',
  },
];

function PreviewQuestionnaires() {
  return (
    <div className="mx-auto w-full max-w-2xl px-5 py-10 sm:px-8">
      <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Choose a questionnaire</h1>
      <p className="mt-3 leading-relaxed text-muted-foreground">
        Either one is enough to start a fictional character. The results are for creative exploration.
      </p>

      <div className="mt-7 divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {QUESTIONNAIRES.map(({ title, description, href, short, full }) => (
          <section key={title} className="p-5 sm:p-6">
            <h2 className="text-xl font-semibold">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
              <Link href={href} className="inline-flex min-h-11 items-center rounded-xl bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
                Start {title.toLowerCase()}
              </Link>
              <span className="text-sm text-muted-foreground">{short}</span>
            </div>
            <Link href={`${href}?mode=full`} className="mt-1 inline-flex min-h-11 items-center text-sm underline underline-offset-4 hover:text-primary">
              Longer {title.toLowerCase()} questionnaire ({full})
            </Link>
          </section>
        ))}
      </div>
      <Link href="/import" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-primary">
        Import results you already have
      </Link>
    </div>
  );
}

function statusClass(status: UserProfile['assessments'][keyof UserProfile['assessments']]['status']) {
  if (status === 'measured') return 'bg-emerald-500/10 text-emerald-800 dark:text-emerald-300';
  if (status === 'placeholder') return 'bg-amber-500/10 text-amber-800 dark:text-amber-300';
  return 'bg-muted text-muted-foreground';
}

function AssessmentList() {
  const [profile] = useState<UserProfile>(() => loadProfile() || createEmptyProfile('My Profile'));

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto w-full max-w-3xl">
        <h1 className="text-xl font-semibold">Assessments</h1>
        <p className="mt-1 text-sm text-muted-foreground">Every assessment is optional. Take the in-app version, use an external source, or skip and keep chatting.</p>

        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => {
            const assessmentModule = profile.assessments[definition.id];
            const ctaHref = definition.mode === 'native'
              ? definition.id === 'personality16'
                ? '/assess/personality'
                : '/assess/moral'
              : '/import';
            const primaryExternalLink = definition.externalLinks?.[0];

            return (
              <section
                key={definition.id}
                className="flex h-full flex-col rounded-[1.75rem] border border-border bg-card p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold text-foreground">{definition.title}</div>
                    <p className="mt-2 text-sm leading-6 text-muted-foreground">{definition.description}</p>
                  </div>
                  <span className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium ${statusClass(assessmentModule.status)}`}>
                    {getAssessmentStatusLabel(assessmentModule.status)}
                  </span>
                </div>

                <div className="mt-5 rounded-2xl border border-border bg-background px-4 py-3 text-sm">
                  <div className="font-medium text-foreground">{definition.summaryLabel}</div>
                  <p className="mt-1 text-muted-foreground">{describeAssessmentSummary(assessmentModule)}</p>
                </div>

                <div className="mt-5 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full border border-border bg-background px-3 py-1.5">
                    {definition.mode === 'native' ? 'In-app available' : 'Manual/import supported'}
                  </span>
                  <span className="rounded-full border border-border bg-background px-3 py-1.5">
                    {definition.fieldDefinitions.length} fields
                  </span>
                </div>

                <div className="mt-6 flex flex-col gap-3">
                  {primaryExternalLink ? (
                    <a
                      href={primaryExternalLink.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-between rounded-2xl border border-border bg-background px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
                    >
                      <span>{primaryExternalLink.label}</span>
                      <ArrowUpRight className="h-4 w-4" />
                    </a>
                  ) : null}

                  <Link
                    href={ctaHref}
                    className="inline-flex items-center justify-between rounded-2xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
                  >
                    <span>{definition.mode === 'native' ? 'Open in app' : 'Add manually'}</span>
                    <FilePenLine className="h-4 w-4" />
                  </Link>

                  {definition.externalLinks && definition.externalLinks.length > 1 ? (
                    <div className="text-xs text-muted-foreground">
                      {definition.externalLinks.length - 1} additional external resource{definition.externalLinks.length > 2 ? 's' : ''} available on the add-data page.
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>

        <section className="mt-8 rounded-[1.75rem] border border-border bg-card p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-foreground">What the statuses mean</h2>
          <div className="mt-4 grid gap-3 md:grid-cols-3 text-sm">
            <div className="rounded-2xl bg-emerald-500/10 px-4 py-3 text-emerald-800 dark:text-emerald-300">
              <div className="font-medium">Completed</div>
              <p className="mt-1">Measured or imported results are present for at least part of that module.</p>
            </div>
            <div className="rounded-2xl bg-amber-500/10 px-4 py-3 text-amber-800 dark:text-amber-300">
              <div className="font-medium">Default only</div>
              <p className="mt-1">A scaffold exists, but it is still labeled as lower-fidelity placeholder data.</p>
            </div>
            <div className="rounded-2xl bg-muted px-4 py-3 text-muted-foreground">
              <div className="font-medium text-foreground">Not yet taken</div>
              <p className="mt-1">No results are saved yet, which never blocks premade chat or later imports.</p>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AssessPage() {
  if (isPublicPreview) return <PreviewQuestionnaires />;

  return (
    <ClientOnly>
      <AssessmentList />
    </ClientOnly>
  );
}
