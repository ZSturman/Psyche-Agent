import Link from 'next/link';
import HomeChatPage from '@/components/chat/HomeChatPage';
import { isPublicPreview } from '@/lib/public-preview';

export default function HomePage() {
  if (!isPublicPreview) return <HomeChatPage />;

  return (
    <section className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-10 px-5 py-10 sm:px-8 sm:py-16 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <div>
        <h1 className="max-w-[16ch] text-balance text-4xl leading-[1.07] font-bold tracking-tight sm:text-5xl">
          Build a fictional character from your answers
        </h1>
        <p className="mt-4 max-w-lg text-base leading-relaxed text-muted-foreground sm:text-lg">
          Take a short personality questionnaire and use your results to shape a character’s voice and choices.
          Save the brief for a story, a role-play, or to explore a different point of view.
        </p>
        <div className="mt-6">
          <Link href="/assess/personality" className="inline-flex min-h-12 items-center rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">
            Start the personality questionnaire
          </Link>
          <p className="mt-2 text-sm text-muted-foreground">25 questions · About 5 minutes</p>
          <Link href="/import" className="mt-2 inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 hover:text-primary">
            Import results you already have
          </Link>
        </div>
        <p className="mt-4 max-w-sm text-xs leading-relaxed text-muted-foreground">
          For adults 18+. Your answers stay in this browser.
        </p>
      </div>

      <figure className="m-0 max-w-lg rounded-2xl border border-border bg-card p-5 sm:p-7">
        <figcaption className="text-sm font-medium text-muted-foreground">Example character brief</figcaption>
        <p className="mt-3 text-2xl font-semibold tracking-tight">Maya, the practical planner</p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          Maya likes a clear plan and makes time to hear everyone out.
        </p>
        <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
            <dt className="text-muted-foreground">How she speaks</dt>
            <dd className="font-medium">Warm and direct</dd>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-3">
            <dt className="text-muted-foreground">What she values</dt>
            <dd className="font-medium">Fairness and follow-through</dd>
          </div>
        </dl>
      </figure>
    </section>
  );
}


