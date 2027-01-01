'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowUpRight, Scale } from 'lucide-react';
import AssessmentWizard from '@/components/assessment/AssessmentWizard';
import QuestionnaireEntry, { type QuestionnaireMode } from '@/components/assessment/QuestionnaireEntry';
import { getMoralQuestions } from '@/data/moral-questions';
import { describeContradictions, findContradictions, scoreMoral } from '@/lib/scoring';
import { loadProfile, saveProfile } from '@/lib/storage';
import { createEmptyProfile, updateAssessment } from '@/lib/profile';
import { AssessmentAnswer } from '@/types/profile';
import { track } from '@/lib/analytics';
import EvidenceNote from '@/components/assessment/EvidenceNote';
import { isPublicPreview } from '@/lib/public-preview';

function MoralAssessment({ initialMode }: { initialMode?: QuestionnaireMode }) {
  const router = useRouter();
  const [mode, setMode] = useState<QuestionnaireMode | null>(initialMode ?? null);

  const handleComplete = (answers: AssessmentAnswer[]) => {
    const questions = getMoralQuestions(mode!);
    const scores = scoreMoral(questions, answers);
    const profile = loadProfile() || createEmptyProfile('My Profile');

    const updated = updateAssessment(profile, 'moralFoundations', scores, 'assessment', {
      summary: `Completed ${mode} Moral Foundations assessment.${describeContradictions(findContradictions('moralFoundations', questions, answers))}`,
      note: mode === 'short'
        ? 'Short assessment completed. This module is measured but lower fidelity than a full questionnaire.'
        : 'Full assessment completed in app.',
    });

    saveProfile(updated);
    track('assessment_completed', { module: 'moralFoundations', mode: mode! });
    router.push('/profile');
  };

  if (!mode) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="mx-auto w-full max-w-2xl rounded-[2rem] border border-border bg-card p-8 shadow-sm">
          <div className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs font-medium text-muted-foreground">
            <Scale className="h-3.5 w-3.5" />
            Optional in-app assessment
          </div>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight">Moral Foundations</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">
            An informal questionnaire we wrote about the themes of Moral Foundations Theory. It is not the researchers’ Moral Foundations Questionnaire, and it has not been validated. It is optional for chat.
          </p>

          <a
            href="https://moralfoundations.org/questionnaires/"
            target="_blank"
            rel="noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-2xl border border-border bg-background px-4 py-3 text-sm font-medium transition-colors hover:bg-muted"
          >
            Open external Moral Foundations questionnaires
            <ArrowUpRight className="h-4 w-4" />
          </a>

          <EvidenceNote about="moral" />

          <div className="mt-8 flex flex-col gap-4">
            <button
              onClick={() => setMode('short')}
              className="rounded-3xl border border-border bg-background p-6 text-left transition-colors hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Short mode</h2>
                <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">18 questions</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Around 4 minutes. A quick in-app read on value framing.
              </p>
            </button>

            <button
              onClick={() => setMode('full')}
              className="rounded-3xl border border-border bg-background p-6 text-left transition-colors hover:bg-muted"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-lg font-semibold">Full mode</h2>
                <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">36 questions</span>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">
                Around 10 minutes. Better if you want stronger detail from the in-app version.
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
        draftKey={`moralFoundations-${mode}`}
        questions={getMoralQuestions(mode)}
        title={isPublicPreview ? 'Values questionnaire' : `Moral Foundations - ${mode === 'short' ? 'Short' : 'Full'} Mode`}
        onComplete={handleComplete}
      />
    </div>
  );
}

export default function MoralAssessmentPage() {
  return <QuestionnaireEntry questionnaire={MoralAssessment} />;
}
