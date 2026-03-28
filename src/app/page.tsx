'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

const FEATURE_STRIPS = [
  {
    title: 'Modular inputs',
    copy: '16 Personalities and Moral Foundations remain native, while Big Five, HEXACO, VIA, RIASEC, Attachment, PERMA, and Basic Needs can be added independently.',
  },
  {
    title: 'Honest data handling',
    copy: 'Measured, placeholder, missing, and inferred signals stay visibly separate across logic, UI, export, and prompt generation.',
  },
  {
    title: 'Target agent controls',
    copy: 'Generate from partial data, build presets, flip into opposite mode, or tune custom filters without overwriting the measured user profile.',
  },
];

export default function HomePage() {
  const router = useRouter();

  return (
    <div className="flex flex-1 flex-col px-4 pb-16 pt-10">
      <div className="mx-auto max-w-6xl w-full">
        <section className="relative overflow-hidden rounded-[2rem] border border-border bg-card px-6 py-10 shadow-sm sm:px-10 sm:py-14">
          <div className="absolute -right-16 top-0 h-40 w-40 rounded-full bg-primary/10 blur-3xl" />
          <div className="absolute bottom-0 left-0 h-40 w-40 rounded-full bg-accent/10 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
            <div>
              <p className="text-sm uppercase tracking-[0.35em] text-primary mb-4">PsycheAgent</p>
              <h1 className="max-w-3xl text-4xl font-bold tracking-tight sm:text-5xl">
                Build an LLM persona from any combination of psychometric signals
              </h1>
              <p className="mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
                Start with 16 Personalities and Moral Foundations, then layer in whichever other frameworks you have taken. Missing modules stay missing. Placeholder scaffolds stay labeled. The app keeps the measured profile honest while still letting you build presets, opposites, and custom tuned agents.
              </p>

              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  onClick={() => router.push('/assess')}
                  className="rounded-2xl bg-primary px-7 py-3.5 text-base font-semibold text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
                >
                  Open assessments
                </button>
                <button
                  onClick={() => router.push('/import')}
                  className="rounded-2xl border border-border px-7 py-3.5 text-base font-semibold hover:bg-muted transition-colors"
                >
                  Import modular results
                </button>
              </div>
            </div>

            <div className="grid gap-4">
              {FEATURE_STRIPS.map((feature, index) => (
                <div key={feature.title} className="rounded-2xl border border-border/80 bg-background/60 p-5">
                  <div className="flex items-center gap-3 mb-2">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                      {index + 1}
                    </div>
                    <h2 className="font-semibold">{feature.title}</h2>
                  </div>
                  <p className="text-sm text-muted-foreground">{feature.copy}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mt-8 grid gap-5 lg:grid-cols-3">
          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm lg:col-span-2">
            <div className="text-sm uppercase tracking-[0.2em] text-muted-foreground mb-3">How it works</div>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="rounded-2xl bg-muted/60 p-5">
                <div className="text-sm font-semibold mb-2">1. Build the profile</div>
                <p className="text-sm text-muted-foreground">
                  Measure or import whichever modules you already have. Every supported assessment can stand on its own.
                </p>
              </div>
              <div className="rounded-2xl bg-muted/60 p-5">
                <div className="text-sm font-semibold mb-2">2. Choose a target</div>
                <p className="text-sm text-muted-foreground">
                  Generate from self, a curated preset, an opposite foil, or a custom filter-tuned blueprint.
                </p>
              </div>
              <div className="rounded-2xl bg-muted/60 p-5">
                <div className="text-sm font-semibold mb-2">3. Export or chat</div>
                <p className="text-sm text-muted-foreground">
                  Export the profile and LLM bundle, or open chat to see how the target persona actually behaves.
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
            <div className="text-sm uppercase tracking-[0.2em] text-muted-foreground mb-3">Supported systems</div>
            <div className="space-y-3 text-sm text-muted-foreground">
              <p><span className="font-semibold text-foreground">Native:</span> 16 Personalities, Moral Foundations</p>
              <p><span className="font-semibold text-foreground">Import-first:</span> Big Five, HEXACO, VIA, O*NET / RIASEC</p>
              <p><span className="font-semibold text-foreground">Relational / wellbeing:</span> Attachment, PERMA, Basic Needs</p>
              <p><span className="font-semibold text-foreground">Separate worldview layer:</span> manual or inferred political and religious signals</p>
            </div>
          </div>
        </section>

        <div className="mt-8 text-center">
          <p className="text-sm text-muted-foreground">
            Already have something saved?{' '}
            <Link href="/profile" className="font-medium text-primary hover:underline">
              Open the profile dashboard
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
