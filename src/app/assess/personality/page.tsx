'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Brain } from 'lucide-react';
import AssessmentWizard from '@/components/assessment/AssessmentWizard';
import QuestionnaireEntry, { type QuestionnaireMode } from '@/components/assessment/QuestionnaireEntry';
import { getPersonalityQuestions } from '@/data/personality-questions';
import { describeContradictions, findContradictions, scorePersonality } from '@/lib/scoring';
import { loadProfile, saveProfile } from '@/lib/storage';
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import { AssessmentAnswer } from '@/types/profile';
import { track } from '@/lib/analytics';
import EvidenceNote from '@/components/assessment/EvidenceNote';
import { isPublicPreview } from '@/lib/public-preview';

function PersonalityAssessment({ initialMode }: { initialMode?: QuestionnaireMode }) {
  const router = useRouter();
  const [mode, setMode] = useState<QuestionnaireMode | null>(initialMode ?? null);

  const handleComplete = (answers: AssessmentAnswer[]) => {
    const questions = getPersonalityQuestions(mode!);
    const scores = scorePersonality(questions, answers);
    const profile = loadProfile() || createEmptyProfile('My Profile');

    const updated = updateAssessment(profile, 'personality16', scores, 'assessment', {
      summary: `Completed ${mode} 16-type personality assessment.${describeContradictions(findContradictions('personality16', questions, answers))}`,
      note: mode === 'short'
        ? 'Short assessment completed. This module is measured but lower fidelity than a full questionnaire.'
        : 'Full assessment completed in app.',
    });

    saveProfile(updated);
    track('assessment_completed', { module: 'personality16', mode: mode! });
    router.push('/profile');
  };

  if (!mode) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mx-auto w-full max-w-2xl rounded-[2rem] border border-border bg-card p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <Brain className="h-3.5 w-3.5" />
            Optional in-app assessment
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">16-Type Personality</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            An informal questionnaire on four type preferences and confidence. It is a conversation starter, not a validated or clinical test, and it is not affiliated with the Myers-Briggs Type Indicator or 16Personalities. It is optional for chat.
          </p>

          <a
            href="https://openpsychometrics.org/tests/OEJTS/"
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            Take an open-source type test elsewhere
            <ArrowUpRight className="h-4 w-4" />
          </a>

          <EvidenceNote about="personality" />

          <div className="mt-8 flex flex-col gap-4">
            <button
              onClick={() => setMode('short')}
              className="rounded-3xl border border-border bg-background p-6 text-left transition-colors hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Short mode</h2>
                <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">25 questions</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Around 5 minutes. Good for a quick in-app baseline.
              </p>
            </button>

            <button
              onClick={() => setMode('full')}
              className="rounded-3xl border border-border bg-background p-6 text-left transition-colors hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Full mode</h2>
                <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">75 questions</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Around 15 minutes. More questions, so a steadier result.
              </p>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col px-4 py-8">
      <AssessmentWizard
        draftKey={`personality16-${mode}`}
        questions={getPersonalityQuestions(mode)}
        title={isPublicPreview ? 'Personality questionnaire' : `16-Type Personality - ${mode === 'short' ? 'Short' : 'Full'} Mode`}
        onComplete={handleComplete}
      />
    </div>
  );
}

export default function PersonalityAssessmentPage() {
  return <QuestionnaireEntry questionnaire={PersonalityAssessment} />;
}
