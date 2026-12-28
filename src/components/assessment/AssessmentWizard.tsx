'use client';

import { useEffect, useRef, useState } from 'react';
import { AssessmentQuestion, AssessmentAnswer } from '@/types/profile';

interface AssessmentWizardProps {
  questions: AssessmentQuestion[];
  title: string;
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

export default function AssessmentWizard({ questions, title, onComplete }: AssessmentWizardProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});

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
    setAnswers(prev => ({ ...prev, [question.id]: value }));
    // Auto-advance after a short delay
    if (currentIndex < questions.length - 1) {
      // A second tap restarts the timer, so it cannot skip a question.
      if (advanceTimer.current) clearTimeout(advanceTimer.current);
      const next = currentIndex + 1;
      advanceTimer.current = setTimeout(() => setCurrentIndex(next), 200);
    }
  };

  const handleSubmit = () => {
    // Skipped questions are left out, not counted as neutral answers.
    const result: AssessmentAnswer[] = questions
      .filter((q) => answers[q.id] !== undefined)
      .map((q) => ({ questionId: q.id, value: answers[q.id] }));
    onComplete(result);
  };

  return (
    <div className="mx-auto max-w-2xl w-full">
      {/* Progress */}
      <div className="mb-8">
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
        <p className="text-lg font-medium leading-relaxed mb-8" aria-live="polite">
          {question.text}
        </p>

        {/* Likert Scale */}
        <div className="space-y-3">
          {LIKERT_LABELS.map((label, i) => {
            const value = i + 1;
            const isSelected = answers[question.id] === value;
            return (
              <button
                key={value}
                aria-pressed={isSelected}
                onClick={() => handleAnswer(value)}
                className={`w-full flex items-center gap-4 rounded-lg border px-4 py-3 text-left text-sm transition-all ${
                  isSelected
                    ? 'border-primary bg-primary/10 text-foreground font-medium'
                    : 'border-border hover:border-primary/40 hover:bg-muted'
                }`}
              >
                <span className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-medium ${
                  isSelected ? 'border-primary bg-primary text-primary-foreground' : 'border-border'
                }`}>
                  {value}
                </span>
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
              Complete Assessment
            </button>
          )}
        </div>
      </div>

      {currentIndex === questions.length - 1 && answeredCount < requiredCount ? (
        <p className="mt-3 text-right text-sm text-muted-foreground">
          Answer {requiredCount - answeredCount} more to finish. Skipped questions are left out of your scores.
        </p>
      ) : null}

      {/* Quick navigation dots */}
      <div className="mt-6 flex flex-wrap gap-1 justify-center">
        {questions.map((q, i) => (
          <button
            key={q.id}
            onClick={() => goTo(i)}
            aria-label={`Question ${i + 1}${answers[q.id] ? ', answered' : ''}`}
            aria-current={i === currentIndex ? 'step' : undefined}
            className={`h-2 w-2 rounded-full transition-colors ${
              i === currentIndex
                ? 'bg-primary'
                : answers[q.id]
                ? 'bg-primary/40'
                : 'bg-border'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
