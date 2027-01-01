'use client';

import { useState } from 'react';
import Link from 'next/link';
import { MessageSquarePlus, X } from 'lucide-react';
import { track } from '@/lib/analytics';
import { useDialog } from '@/components/ui/useDialog';

type Status = 'idle' | 'sending' | 'success' | 'error';

/**
 * Feedback button + modal. It floats on wide screens used with a mouse. On phones
 * and tablets it would crowd the Send button, above all with the keyboard open, so there it sits
 * below the footer. Posts JSON to NEXT_PUBLIC_FEEDBACK_ENDPOINT
 * (Formspree or compatible). Without one it offers NEXT_PUBLIC_FEEDBACK_EMAIL,
 * or GitHub issues if that is not set either.
 */
export default function FeedbackWidget() {
  const endpoint = process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT?.trim() || '';
  const fallbackEmail = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL?.trim() || '';
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dialogRef = useDialog(open, () => setOpen(false));

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!endpoint) return;

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      name: String(data.get('name') ?? '').trim(),
      email: String(data.get('email') ?? '').trim(),
      message: String(data.get('message') ?? '').trim(),
      page: typeof window !== 'undefined' ? window.location.pathname : '',
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
    };

    if (!payload.message) {
      setErrorMessage('Please add a message before sending.');
      setStatus('error');
      return;
    }

    setStatus('sending');
    setErrorMessage(null);

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`Submission failed (${res.status})`);
      form.reset();
      setStatus('success');
      track('feedback_submitted');
    } catch {
      setStatus('error');
      setErrorMessage('That did not send. Check your connection and try again.');
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setStatus('idle');
          setErrorMessage(null);
        }}
        aria-label="Send feedback"
        className="mx-auto my-3 flex items-center gap-2 sm:pointer-fine:fixed sm:pointer-fine:bottom-4 sm:pointer-fine:right-4 sm:pointer-fine:z-40 sm:pointer-fine:m-0 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
      >
        <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
        <span>Feedback</span>
      </button>

      {open ? (
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="psyche-feedback-title"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="relative w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close feedback form"
              className="absolute right-3 top-3 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
            >
              <X className="h-4 w-4" />
            </button>

            <h2 id="psyche-feedback-title" className="text-lg font-semibold mb-1">
              Send feedback
            </h2>
            <p className="text-sm text-muted-foreground mb-4">
              Bug, idea, or first impression. Nobody monitors this for emergencies: if you are in crisis, please use the services on our{' '}
              <Link href="/support" onClick={() => setOpen(false)} className="underline">support page</Link>.
            </p>

            {endpoint ? (
              <form onSubmit={onSubmit} className="space-y-3" aria-busy={status === 'sending'}>
                <label className="block">
                  <span className="text-xs font-medium text-foreground">Name (optional)</span>
                  <input
                    name="name"
                    type="text"
                    autoComplete="name"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-foreground">Email (optional)</span>
                  <input
                    name="email"
                    type="email"
                    autoComplete="email"
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block">
                  <span className="text-xs font-medium text-foreground">Message</span>
                  <textarea
                    name="message"
                    rows={4}
                    maxLength={5000}
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <p className="text-xs text-muted-foreground">
                  Sends your message, the page you are on, and your browser version. Your chats and profile are not included.
                </p>

                <div role="status" aria-live="polite" className="min-h-[1.25rem]">
                  {status === 'success' ? (
                    <p className="text-sm text-emerald-800 dark:text-emerald-300">Thanks — we got it.</p>
                  ) : status === 'error' && errorMessage ? (
                    <p className="text-sm text-destructive">{errorMessage}</p>
                  ) : null}
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-xl border border-border px-4 py-2 text-sm font-medium hover:bg-muted transition-colors"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={status === 'sending'}
                    className="rounded-xl bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity disabled:opacity-60"
                  >
                    {status === 'sending' ? 'Sending…' : 'Send'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-sm text-muted-foreground">
                {fallbackEmail ? (
                  <p>
                    Email us at{' '}
                    <a
                      href={`mailto:${fallbackEmail}?subject=PsycheAgent feedback`}
                      className="font-medium text-primary underline"
                    >
                      {fallbackEmail}
                    </a>
                    .
                  </p>
                ) : (
                  <p>
                    Please open an issue on{' '}
                    <a
                      href="https://github.com/ZSturman/Psyche-Agent/issues"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline"
                    >
                      GitHub
                    </a>
                    . Issues are public, so leave out personal details, chats, and API keys.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
