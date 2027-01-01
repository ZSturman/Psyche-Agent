'use client';

import { Suspense, type ComponentType } from 'react';
import { useSearchParams } from 'next/navigation';
import ClientOnly from '@/components/ui/ClientOnly';
import { isPublicPreview } from '@/lib/public-preview';

export type QuestionnaireMode = 'short' | 'full';
type Questionnaire = ComponentType<{ initialMode?: QuestionnaireMode }>;

function StartWithQuestions({ questionnaire: Questionnaire }: { questionnaire: Questionnaire }) {
  const mode = useSearchParams().get('mode') === 'full' ? 'full' : 'short';
  return <Questionnaire key={mode} initialMode={mode} />;
}

export default function QuestionnaireEntry({ questionnaire: Questionnaire }: { questionnaire: Questionnaire }) {
  if (!isPublicPreview) return <Questionnaire />;

  return (
    <Suspense>
      <ClientOnly>
        <StartWithQuestions questionnaire={Questionnaire} />
      </ClientOnly>
    </Suspense>
  );
}
