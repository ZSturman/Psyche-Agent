'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AssessmentWizard from '@/components/assessment/AssessmentWizard';
import { getMoralQuestions } from '@/data/moral-questions';
import { scoreMoral } from '@/lib/scoring';
import { saveProfile, loadProfile, generateId } from '@/lib/storage';
import { AssessmentAnswer, PersonalityProfile } from '@/types/profile';

export default function MoralAssessmentPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'short' | 'full' | null>(null);

  const handleComplete = (answers: AssessmentAnswer[]) => {
    const questions = getMoralQuestions(mode!);
    const scores = scoreMoral(questions, answers);

    const existing = loadProfile();
    const personality: PersonalityProfile = existing?.personality || {
      extraversion: 50, intuition: 50, thinking: 50,
      judging: 50, assertive: 50,
    };

    saveProfile({
      personality,
      moral: scores,
      metadata: {
        id: existing?.metadata.id || generateId(),
        name: existing?.metadata.name || 'My Profile',
        source: existing?.personality ? 'hybrid' : 'assessment',
        createdAt: existing?.metadata.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    });

    router.push('/profile');
  };

  if (!mode) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mx-auto max-w-lg w-full text-center">
          <div className="mb-4 text-4xl">⚖️</div>
          <h1 className="mb-2 text-2xl font-bold">Moral Foundations Assessment</h1>
          <p className="mb-8 text-muted-foreground">
            Choose a mode to begin. This assessment measures your six moral foundation dimensions.
          </p>
          <div className="flex flex-col gap-4">
            <button
              onClick={() => setMode('short')}
              className="rounded-xl border border-border bg-card p-6 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Short Mode</h3>
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">18 questions</span>
              </div>
              <p className="text-sm text-muted-foreground">~4 minutes. Quick estimate of your moral foundations.</p>
            </button>
            <button
              onClick={() => setMode('full')}
              className="rounded-xl border border-border bg-card p-6 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Full Mode</h3>
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">36 questions</span>
              </div>
              <p className="text-sm text-muted-foreground">~10 minutes. More accurate moral profile.</p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-8">
      <AssessmentWizard
        questions={getMoralQuestions(mode)}
        title={`Moral Foundations — ${mode === 'short' ? 'Short' : 'Full'} Mode`}
        onComplete={handleComplete}
      />
    </div>
  );
}
