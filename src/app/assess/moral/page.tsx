'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AssessmentWizard from '@/components/assessment/AssessmentWizard';
import { getMoralQuestions } from '@/data/moral-questions';
import { scoreMoral } from '@/lib/scoring';
import { loadProfile, saveProfile } from '@/lib/storage';
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import { AssessmentAnswer } from '@/types/profile';

export default function MoralAssessmentPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'short' | 'full' | null>(null);

  const handleComplete = (answers: AssessmentAnswer[]) => {
    const questions = getMoralQuestions(mode!);
    const scores = scoreMoral(questions, answers);
    const profile = loadProfile() || createEmptyProfile('My Profile');

    const updated = updateAssessment(profile, 'moralFoundations', scores, 'assessment', {
      summary: `Completed ${mode} Moral Foundations assessment`,
      note: mode === 'short'
        ? 'Short assessment completed. This module is measured but lower fidelity than a full questionnaire.'
        : 'Full assessment completed in app.',
    });

    saveProfile(updated);
    router.push('/profile');
  };

  if (!mode) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mx-auto max-w-lg w-full text-center">
          <div className="mb-4 text-4xl">⚖️</div>
          <h1 className="mb-2 text-2xl font-bold">Moral Foundations Assessment</h1>
          <p className="mb-8 text-muted-foreground">
            This native assessment still works the same way, but now it feeds just one independent module in a larger modular profile. You can keep using the app even if the other modules stay empty.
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
              <p className="text-sm text-muted-foreground">~4 minutes. Quick measured moral profile.</p>
            </button>
            <button
              onClick={() => setMode('full')}
              className="rounded-xl border border-border bg-card p-6 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Full Mode</h3>
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">36 questions</span>
              </div>
              <p className="text-sm text-muted-foreground">~10 minutes. Best fidelity for value-framing differences.</p>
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
        title={`Moral Foundations - ${mode === 'short' ? 'Short' : 'Full'} Mode`}
        onComplete={handleComplete}
      />
    </div>
  );
}
