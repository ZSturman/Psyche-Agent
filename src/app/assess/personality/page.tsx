'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import AssessmentWizard from '@/components/assessment/AssessmentWizard';
import { getPersonalityQuestions } from '@/data/personality-questions';
import { scorePersonality } from '@/lib/scoring';
import { loadProfile, saveProfile } from '@/lib/storage';
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import { AssessmentAnswer } from '@/types/profile';

export default function PersonalityAssessmentPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'short' | 'full' | null>(null);

  const handleComplete = (answers: AssessmentAnswer[]) => {
    const questions = getPersonalityQuestions(mode!);
    const scores = scorePersonality(questions, answers);
    const profile = loadProfile() || createEmptyProfile('My Profile');

    const updated = updateAssessment(profile, 'personality16', scores, 'assessment', {
      summary: `Completed ${mode} 16 Personalities assessment`,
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
          <div className="mb-4 text-4xl">🧠</div>
          <h1 className="mb-2 text-2xl font-bold">16 Personalities Assessment</h1>
          <p className="mb-8 text-muted-foreground">
            This native assessment still feeds the modular profile system. Missing modules stay missing; finishing this one just gives the persona generator more signal to work with.
          </p>
          <div className="flex flex-col gap-4">
            <button
              onClick={() => setMode('short')}
              className="rounded-xl border border-border bg-card p-6 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Short Mode</h3>
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">25 questions</span>
              </div>
              <p className="text-sm text-muted-foreground">~5 minutes. Fast measured profile with slightly less nuance.</p>
            </button>
            <button
              onClick={() => setMode('full')}
              className="rounded-xl border border-border bg-card p-6 text-left hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <h3 className="font-semibold">Full Mode</h3>
                <span className="text-xs text-muted-foreground bg-muted px-3 py-1 rounded-full">75 questions</span>
              </div>
              <p className="text-sm text-muted-foreground">~15 minutes. Best fidelity for the personality portion of the modular profile.</p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-8">
      <AssessmentWizard
        questions={getPersonalityQuestions(mode)}
        title={`16 Personalities - ${mode === 'short' ? 'Short' : 'Full'} Mode`}
        onComplete={handleComplete}
      />
    </div>
  );
}
