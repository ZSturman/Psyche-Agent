'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';

const STORAGE_KEY = 'psyche-agent-onboarding-dismissed-v1';
const LEGAL_ACK_KEY = 'psyche-agent-legal-acknowledged-at-v1';

/**
 * One-screen first-visit overlay. Doubles as the legal acknowledgment surface
 * required by Phase 4 — pressing "Got it" persists both the onboarding
 * dismissal flag and a `psyche-agent-legal-acknowledged-at-v1` ISO timestamp
 * so we have a record of when the visitor saw the privacy/terms summary.
 * Keyboard-dismissible (Esc) and autofocuses the primary action.
 */
export default function OnboardingOverlay() {
  const [show, setShow] = useState(false);

  // localStorage is browser-only; defer the read to a post-hydration effect to
  // avoid SSR/CSR mismatch. The set-state-in-effect rule is suppressed because
  // this is the canonical way to gate first-visit UI on client-only state.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let shouldShow = false;
    try {
      shouldShow = !localStorage.getItem(STORAGE_KEY);
    } catch {
      // localStorage blocked; default to showing the overlay.
      shouldShow = true;
    }
    if (shouldShow) setShow(true); // eslint-disable-line react-hooks/set-state-in-effect -- gating client-only first-visit UI
  }, []);

  function dismiss() {
    try {
      localStorage.setItem(STORAGE_KEY, '1');
      localStorage.setItem(LEGAL_ACK_KEY, new Date().toISOString());
    } catch {
      // No-op if storage is blocked.
    }
    setShow(false);
  }

  useEffect(() => {
    if (!show) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'Escape') dismiss();
    }
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [show]);

  if (!show) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="psyche-onboarding-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-sm"
    >
      <div className="relative max-w-lg w-full rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss welcome message"
          className="absolute right-3 top-3 rounded-full p-2 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <p className="text-xs uppercase tracking-[0.25em] text-primary mb-2">Welcome</p>
        <h2 id="psyche-onboarding-title" className="text-2xl font-bold mb-3">
          PsycheAgent is chat-first.
        </h2>
        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
          Pick a premade persona and start a conversation. You can add your own
          16 Personalities or Moral Foundations data later — none of it is required.
        </p>
        <ul className="text-sm text-muted-foreground space-y-2 mb-5">
          <li>
            <span className="font-medium text-foreground">Local-first.</span>{' '}
            Profiles, chat history, and API keys live in your browser only.
          </li>
          <li>
            <span className="font-medium text-foreground">No accounts.</span>{' '}
            Nothing to sign up for. Use it, close the tab, you&apos;re done.
          </li>
          <li>
            <span className="font-medium text-foreground">Bring your own key (optional).</span>{' '}
            We provide a free demo provider; add your own for higher limits.
          </li>
        </ul>

        <p className="text-xs text-muted-foreground mb-5 leading-relaxed">
          By continuing you acknowledge our{' '}
          <Link href="/legal/privacy" className="underline hover:text-foreground">privacy policy</Link>,{' '}
          <Link href="/legal/terms" className="underline hover:text-foreground">terms of use</Link>, and{' '}
          <Link href="/legal/responsible-use" className="underline hover:text-foreground">responsible-use guidance</Link>.
          Outputs are exploratory, not clinical.
        </p>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={dismiss}
            autoFocus
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
