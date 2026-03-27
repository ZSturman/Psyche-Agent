'use client';

import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function HomePage() {
  const router = useRouter();

  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4">
      <div className="mx-auto max-w-3xl text-center">
        {/* Hero */}
        <div className="mb-4 text-6xl">✦</div>
        <h1 className="mb-4 text-4xl font-bold tracking-tight sm:text-5xl">
          PsycheAgent
        </h1>
        <p className="mb-8 text-lg text-muted-foreground max-w-xl mx-auto">
          Transform your personality test results and moral psychology profile into a custom AI agent persona that shapes how your LLM communicates.
        </p>

        {/* CTA Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-16">
          <button
            onClick={() => router.push('/assess')}
            className="w-full sm:w-auto rounded-xl bg-primary px-8 py-3 text-base font-semibold text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
          >
            Take the Assessments
          </button>
          <button
            onClick={() => router.push('/import')}
            className="w-full sm:w-auto rounded-xl border border-border px-8 py-3 text-base font-semibold hover:bg-muted transition-colors"
          >
            Import Existing Results
          </button>
        </div>

        {/* How it works */}
        <div className="grid gap-6 sm:grid-cols-3 text-left">
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">1</div>
            <h3 className="mb-2 font-semibold">Input Your Profile</h3>
            <p className="text-sm text-muted-foreground">
              Complete in-app personality and moral foundations assessments, or import existing results from outside sources.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">2</div>
            <h3 className="mb-2 font-semibold">Generate Your Agent</h3>
            <p className="text-sm text-muted-foreground">
              Your psychometric scores are interpreted into communication traits, tone, reasoning style, and moral framing tendencies.
            </p>
          </div>
          <div className="rounded-xl border border-border bg-card p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary font-bold">3</div>
            <h3 className="mb-2 font-semibold">Chat with Your Persona</h3>
            <p className="text-sm text-muted-foreground">
              Your custom AI agent uses the generated persona as a persistent personality layer. Edit, refine, and export anytime.
            </p>
          </div>
        </div>

        {/* What it captures */}
        <div className="mt-16 text-left">
          <h2 className="mb-6 text-center text-2xl font-bold">Two Psychometric Dimensions</h2>
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-3 text-lg font-semibold text-primary">16 Personalities</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• <strong>Energy:</strong> Introversion ↔ Extraversion</li>
                <li>• <strong>Mind:</strong> Sensing ↔ Intuition</li>
                <li>• <strong>Nature:</strong> Feeling ↔ Thinking</li>
                <li>• <strong>Tactics:</strong> Perceiving ↔ Judging</li>
                <li>• <strong>Identity:</strong> Turbulent ↔ Assertive</li>
              </ul>
            </div>
            <div className="rounded-xl border border-border bg-card p-6">
              <h3 className="mb-3 text-lg font-semibold text-primary">Moral Foundations</h3>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>• <strong>Care / Harm:</strong> Sensitivity to suffering</li>
                <li>• <strong>Fairness / Cheating:</strong> Justice and equal treatment</li>
                <li>• <strong>Loyalty / Betrayal:</strong> Group cohesion and faithfulness</li>
                <li>• <strong>Authority / Subversion:</strong> Respect for hierarchy</li>
                <li>• <strong>Sanctity / Degradation:</strong> Dignity and principled boundaries</li>
                <li>• <strong>Liberty / Oppression:</strong> Autonomy and self-determination</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-12 mb-8 text-center">
          <p className="text-sm text-muted-foreground">
            Already have a profile?{' '}
            <Link href="/profile" className="text-primary hover:underline font-medium">
              View your dashboard →
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
