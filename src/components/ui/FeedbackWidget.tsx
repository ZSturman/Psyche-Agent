'use client';

import { useEffect, useRef, useState } from 'react';
import { MessageSquarePlus, X } from 'lucide-react';
import { track } from '@/lib/analytics';

type Status = 'idle' | 'sending' | 'success' | 'error';

/**
 * Floating feedback button + modal. Posts JSON to the configured Formspree
 * endpoint (or compatible). If `NEXT_PUBLIC_FEEDBACK_ENDPOINT` is unset the
 * widget renders a "Email us" mailto fallback so it never silently fails.
 */
export default function FeedbackWidget() {
  const endpoint = process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT?.trim() || '';
  const fallbackEmail = process.env.NEXT_PUBLIC_FEEDBACK_EMAIL?.trim() || '';
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<Status>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setOpen(false);
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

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
    } catch (err) {
      setStatus('error');
      setErrorMessage(err instanceof Error ? err.message : 'Submission failed.');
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
        className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg hover:opacity-90 transition-opacity"
      >
        <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
        <span className="hidden sm:inline">Feedback</span>
      </button>

      {open ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="psyche-feedback-title"
          className="fixed inset-0 z-[60] flex items-end justify-center bg-foreground/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            ref={dialogRef}
            className="relative w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-xl"
          >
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
              Bug, idea, or first impression — we read every one.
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
                    required
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>

                <div role="status" aria-live="polite" className="min-h-[1.25rem]">
                  {status === 'success' ? (
                    <p className="text-sm text-emerald-700">Thanks — we got it.</p>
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
                <p className="mb-3">
                  The feedback endpoint is not configured for this deployment.
                </p>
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
                    File an issue on{' '}
                    <a
                      href="https://github.com/ZSturman/Psyche-Agent/issues"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-primary underline"
                    >
                      GitHub
                    </a>
                    .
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
