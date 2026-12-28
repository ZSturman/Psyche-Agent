'use client';

import { useEffect } from 'react';
import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[psyche-agent] route error:', error);
  }, [error]);

  return (
    <div className="flex flex-1 items-center justify-center px-6 py-16">
      <div className="max-w-md text-center">
        <p className="text-xs uppercase tracking-widest text-neutral-600 dark:text-neutral-400">Something broke</p>
        <h1 className="mt-3 text-2xl font-semibold text-neutral-900 dark:text-neutral-100">
          This page hit an unexpected error
        </h1>
        <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-400">
          Your saved data has not been changed. You can try again, or go back to the home page.
        </p>
        {error?.digest ? (
          <p className="mt-4 font-mono text-[11px] text-neutral-600 dark:text-neutral-400">ref: {error.digest}</p>
        ) : null}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="rounded-md bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-700 dark:bg-neutral-100 dark:text-neutral-900"
          >
            Try again
          </button>
          <Link
            href="/"
            className="rounded-md border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-100 dark:border-neutral-700 dark:text-neutral-200 dark:hover:bg-neutral-900"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}
