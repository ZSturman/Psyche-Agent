'use client';

import { useEffect, useRef, useState } from 'react';
import { loadAssessmentDraft, saveAssessmentDraft } from '@/lib/storage';
import { AssessmentQuestion, AssessmentAnswer } from '@/types/profile';
import { isPublicPreview } from '@/lib/public-preview';

interface AssessmentWizardProps {
  questions: AssessmentQuestion[];
  title: string;
  /** Where unfinished answers are kept on this device. */
  draftKey: string;
  onComplete: (answers: AssessmentAnswer[]) => void;
}

const LIKERT_LABELS = [
  'Strongly Disagree',
  'Disagree',
  'Somewhat Disagree',
  'Neutral',
  'Somewhat Agree',
  'Agree',
  'Strongly Agree',
];

/** The questionnaire entry mounts this in the browser so saved drafts can be read immediately. */
export default function AssessmentWizard({ questions, title, draftKey, onComplete }: AssessmentWizardProps) {
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    const draft = loadAssessmentDraft(draftKey);
    return Object.fromEntries(questions.flatMap((q) => (draft[q.id] >= 1 && draft[q.id] <= 7 ? [[q.id, draft[q.id]]] : [])));
  });
  const [resumed, setResumed] = useState(() => Object.keys(answers).length > 0);
  const [currentIndex, setCurrentIndex] = useState(() => {
    const lastAnswered = questions.findLastIndex((q) => answers[q.id] !== undefined);
    return Math.min(lastAnswered + 1, questions.length - 1);
  });

  const question = questions[currentIndex];
  const progress = ((currentIndex + 1) / questions.length) * 100;
  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === questions.length;
  const requiredCount = Math.ceil(questions.length * 0.8);
  const advanceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const goTo = (index: number) => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
    setCurrentIndex(Math.max(0, Math.min(questions.length - 1, index)));
  };

  useEffect(() => () => {
    if (advanceTimer.current) clearTimeout(advanceTimer.current);
  }, []);

  const handleAnswer = (value: number) => {
    const next = { ...answers, [question.id]: value };
    setAnswers(next);
    saveAssessmentDraft(draftKey, next);
    // Auto-advance after a short delay
    if (currentIndex < questions.length - 1) {
      // A second tap restarts the timer, so it cannot skip a question.
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      advanceTimer.current = setTimeout(() => setCurrentIndex(currentIndex + 1), 200);
    }
  };

  const handleSubmit = () => {
    // Skipped questions are left out, not counted as neutral answers.
    const result: AssessmentAnswer[] = questions
      .filter((q) => answers[q.id] !== undefined)
      .map((q) => ({ questionId: q.id, value: answers[q.id] }));
    saveAssessmentDraft(draftKey, {});
    onComplete(result);
  };

  const handleStartOver = () => {
    setAnswers({});
    saveAssessmentDraft(draftKey, {});
    setResumed(false);
    goTo(0);
  };

  const questionNavigation = (
    <div className="mt-6 flex flex-wrap justify-center">
      {questions.map((q, i) => (
        <button
          key={q.id}
          onClick={() => goTo(i)}
          aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}`}
          aria-current={i === currentIndex ? 'step' : undefined}
          className="group flex h-6 w-6 items-center justify-center"
        >
          <span
            className={`h-2 w-2 rounded-full transition-colors ${
              i === currentIndex ? 'bg-primary' : answers[q.id] ? 'bg-primary/40' : 'bg-border group-hover:bg-muted-foreground'
            }`}
          />
        </button>
      ))}
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl w-full">
      {resumed ? (
        <div role="status" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-4 py-3 text-sm">
          <span>Welcome back. Your earlier answers were kept on this device.</span>
          <button type="button" onClick={handleStartOver} className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted">
            Start over
          </button>
        </div>
      ) : null}

      {/* Progress */}
      <div className={isPublicPreview ? 'mb-5' : 'mb-8'}>
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-medium text-muted-foreground">{title}</span>
          <span className="text-sm text-muted-foreground">
            {currentIndex + 1} / {questions.length}
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      {/* Question */}
      <div className="rounded-xl border border-border bg-card p-5 sm:p-8 mb-6">
        <h1 className="sr-only">{title}</h1>
        <p id="question" className={`text-lg font-medium leading-relaxed ${isPublicPreview ? 'mb-5' : 'mb-8'}`} aria-live="polite">
          <span className="sr-only">Question {currentIndex + 1} of {questions.length}. </span>
          {question.text}
        </p>

        {/* Likert Scale */}
        <div role="group" aria-labelledby="question" className={isPublicPreview ? 'space-y-2' : 'space-y-3'}>
          {LIKERT_LABELS.map((label, i) => {
            const value = i + 1;
            const isSelected = answers[question.id] === value;
            return (
              <button
                key={value}
                aria-pressed={isSelected}
                onClick={() => handleAnswer(value)}
                className={`w-full flex items-center gap-4 rounded-lg border px-4 text-left text-sm transition-all ${isPublicPreview ? 'min-h-11 py-2' : 'py-3'} ${
                  isSelected
                    ? 'border-primary bg-primary/10 text-foreground font-medium'
                    : 'border-border hover:border-primary/40 hover:bg-muted'
                }`}
              >
                {!isPublicPreview && <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-medium ${
                  isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                }`}>
                  {value}
                </span>}
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => goTo(currentIndex - 1)}
          disabled={currentIndex === 0}
          className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground disabled:opacity-30"
        >
          ← Previous
        </button>

        <div className="flex gap-2">
          {currentIndex < questions.length - 1 && (
            <button
              onClick={() => goTo(currentIndex + 1)}
              className="rounded-lg px-4 py-2 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              Skip →
            </button>
          )}
          {(currentIndex === questions.length - 1 || allAnswered) && (
            <button
              onClick={handleSubmit}
              disabled={answeredCount < requiredCount}
              className="rounded-xl bg-primary px-6 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-40 transition-opacity"
            >
              {isPublicPreview ? 'See my results' : 'Complete Assessment'}
            </button>
          )}
        </div>
      </div>

      {currentIndex === questions.length - 1 && answeredCount < requiredCount ? (
        <p className="mt-3 text-right text-sm text-muted-foreground">
          Answer {requiredCount - answeredCount} more to finish. Skipped questions are left out of your scores.
        </p>
      ) : null}

      {isPublicPreview ? (
        <details className="mt-4 text-sm text-muted-foreground">
          <summary className="cursor-pointer py-2 hover:text-foreground">Jump to a question</summary>
          {questionNavigation}
        </details>
      ) : questionNavigation}
    </div>
  );
}
