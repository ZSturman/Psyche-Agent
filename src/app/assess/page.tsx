'use client';

import Link from 'next/link';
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

export default function AssessPage() {
  const [profile] = useState<UserProfile>(() => loadProfile() || createEmptyProfile('My Profile'));

  return (
    <div className="flex flex-1 flex-col px-4 py-10">
      <div className="mx-auto max-w-5xl w-full">
        <div className="max-w-3xl">
          <p className="text-sm uppercase tracking-[0.25em] text-primary mb-3">Assessment Studio</p>
          <h1 className="text-3xl font-bold sm:text-4xl mb-3">Modular profile building</h1>
          <p className="text-muted-foreground text-base sm:text-lg">
            Native assessments are still available for 16 Personalities and Moral Foundations. Every other supported framework can be imported independently, and anything you have not taken yet simply stays marked as not yet taken.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3 mt-10">
          {ASSESSMENT_DEFINITIONS_ARRAY.map((definition) => {
            const assessmentModule = profile.assessments[definition.id];
            const statusLabel = getAssessmentStatusLabel(assessmentModule.status);
            const ctaHref = definition.mode === 'native'
              ? definition.id === 'personality16'
                ? '/assess/personality'
                : '/assess/moral'
              : '/import';

            return (
              <div
                key={definition.id}
                className="rounded-2xl border border-border bg-card p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <div className="text-3xl mb-3">{definition.icon}</div>
                    <h2 className="text-xl font-semibold">{definition.title}</h2>
                    <p className="text-sm text-muted-foreground mt-2">{definition.description}</p>
                  </div>
                    <span className={`rounded-full px-3 py-1 text-xs font-medium ${
                    assessmentModule.status === 'measured'
                      ? 'bg-emerald-500/10 text-emerald-700'
                      : assessmentModule.status === 'placeholder'
                      ? 'bg-amber-500/10 text-amber-700'
                      : 'bg-muted text-muted-foreground'
                  }`}>
                    {statusLabel}
                  </span>
                </div>

                <div className="mt-5 rounded-xl bg-muted/60 px-4 py-3 text-sm text-muted-foreground">
                  <div className="font-medium text-foreground mb-1">{definition.summaryLabel}</div>
                  <p>{describeAssessmentSummary(assessmentModule)}</p>
                </div>

                <div className="mt-5 flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">
                    {definition.mode === 'native' ? 'Native in-app assessment' : 'Import-first module'}
                  </span>
                  <Link
                    href={ctaHref}
                    className="rounded-full border border-border px-4 py-2 font-medium hover:bg-muted transition-colors"
                  >
                    {definition.mode === 'native' ? 'Open assessment' : 'Import results'}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-8 rounded-2xl border border-border bg-card p-6">
          <h2 className="text-lg font-semibold mb-2">Status rules</h2>
          <div className="grid gap-3 md:grid-cols-3 text-sm">
            <div className="rounded-xl bg-emerald-500/10 px-4 py-3 text-emerald-800">
              <div className="font-medium">Completed</div>
              <p>Measured results are present for at least part of that module.</p>
            </div>
            <div className="rounded-xl bg-amber-500/10 px-4 py-3 text-amber-800">
              <div className="font-medium">Default only</div>
              <p>The app has a scaffold or placeholder, but not a directly measured result.</p>
            </div>
            <div className="rounded-xl bg-muted px-4 py-3 text-muted-foreground">
              <div className="font-medium text-foreground">Not yet taken</div>
              <p>No result has been imported or measured for that module yet.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
