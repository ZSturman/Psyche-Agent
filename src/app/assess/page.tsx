'use client';

import Link from 'next/link';

export default function AssessPage() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-12">
      <div className="mx-auto max-w-2xl w-full text-center">
        <h1 className="mb-2 text-3xl font-bold">Take an Assessment</h1>
        <p className="mb-10 text-muted-foreground">
          Complete one or both assessments to generate your psychometric profile.
        </p>

        <div className="grid gap-6 sm:grid-cols-2">
          <Link
            href="/assess/personality"
            className="group rounded-xl border border-border bg-card p-8 text-left transition-all hover:border-primary/40 hover:shadow-lg"
          >
            <div className="mb-4 text-3xl">🧠</div>
            <h2 className="mb-2 text-xl font-semibold group-hover:text-primary transition-colors">
              16 Personalities
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Measures five cognitive dimensions: Energy, Mind, Nature, Tactics, and Identity.
            </p>
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-3 py-1">Short: ~5 min</span>
              <span className="rounded-full bg-muted px-3 py-1">Full: ~15 min</span>
            </div>
          </Link>

          <Link
            href="/assess/moral"
            className="group rounded-xl border border-border bg-card p-8 text-left transition-all hover:border-primary/40 hover:shadow-lg"
          >
            <div className="mb-4 text-3xl">⚖️</div>
            <h2 className="mb-2 text-xl font-semibold group-hover:text-primary transition-colors">
              Moral Foundations
            </h2>
            <p className="mb-4 text-sm text-muted-foreground">
              Measures six moral dimensions: Care, Fairness, Loyalty, Authority, Sanctity, and Liberty.
            </p>
            <div className="flex gap-3 text-xs text-muted-foreground">
              <span className="rounded-full bg-muted px-3 py-1">Short: ~4 min</span>
              <span className="rounded-full bg-muted px-3 py-1">Full: ~10 min</span>
            </div>
          </Link>
        </div>

        <div className="mt-8 text-sm text-muted-foreground">
          <p>
            Already have results?{' '}
            <Link href="/import" className="text-primary hover:underline font-medium">
              Import them instead →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
