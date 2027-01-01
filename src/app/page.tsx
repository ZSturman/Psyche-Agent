import Link from 'next/link';
import HomeChatPage from '@/components/chat/HomeChatPage';
import { isPublicPreview } from '@/lib/public-preview';

export default function HomePage() {
  if (!isPublicPreview) return <HomeChatPage />;

  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
      <h1 className="max-w-xl text-3xl font-bold tracking-tight sm:text-5xl">Explore personality and values</h1>
      <p className="mt-4 max-w-xl text-muted-foreground">
        Answer a questionnaire or import scores you already have, then use the results to build a fictional character.
        This free preview saves your work in this browser. Live chat is unavailable here.
      </p>
      <div className="mt-7 flex flex-wrap gap-3">
        <Link href="/assess" className="rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground hover:opacity-90">
          Take a questionnaire
        </Link>
        <Link href="/agent" className="rounded-xl border border-border px-5 py-3 text-sm font-semibold hover:bg-muted">
          Build a character
        </Link>
      </div>
    </section>
  );
}


