'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { X } from 'lucide-react';
import { useDialog } from '@/components/ui/useDialog';
import { isPublicPreview } from '@/lib/public-preview';

// Raise the version when the privacy page or terms change in a way people should
// see again, and add the old key to `clearAllAppData()`.
const STORAGE_KEY = 'psyche-agent-onboarding-dismissed-v2';
const LEGAL_ACK_KEY = 'psyche-agent-legal-acknowledged-at-v2';

/**
 * One-screen first-visit overlay. Doubles as the legal acknowledgment surface
 * required by Phase 4 — pressing "Got it" persists both the onboarding
 * dismissal flag and a `psyche-agent-legal-acknowledged-at-v2` ISO timestamp
 * so we have a record of when the visitor saw the privacy/terms summary.
 * Keyboard-dismissible (Esc) and focuses the primary action.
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

  const dialogRef = useDialog(show, dismiss);

  if (!show) return null;

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="psyche-onboarding-title"
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-black/40 p-4 backdrop-blur-sm"
    >
      <div className="relative my-auto max-w-lg w-full rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-xl">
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
          {isPublicPreview ? 'Build a character from personality and values.' : 'Talk with characters who see things differently.'}
        </h2>
        <p className="text-sm text-muted-foreground mb-4 leading-relaxed">
          {isPublicPreview
            ? 'Take an informal questionnaire or import existing results to build a fictional character. For adults aged 18 or over.'
            : 'Pick a character and start chatting. If you like, answer a short questionnaire to get a character based on you. For adults aged 18 or over.'}
        </p>
        <ul className="text-sm text-muted-foreground space-y-2 mb-5">
          {!isPublicPreview && <li>
            <span className="font-medium text-foreground">It is an AI.</span>{' '}
            Characters are invented, can get facts wrong or make them up, and do not speak for any group.
          </li>}
          <li>
            <span className="font-medium text-foreground">It is not therapy or a diagnosis.</span>{' '}
            The questionnaires are informal and have not been scientifically tested. If you are struggling, <Link href="/support" onClick={dismiss} className="underline hover:text-foreground">see where to find support</Link>.
          </li>
          <li>
            <span className="font-medium text-foreground">Saved on this device.</span>{' '}
            {isPublicPreview
              ? 'Your profile and characters stay in this browser. You can delete them on the Profile page.'
              : 'Your profile, chats, and any API key stay in this browser. When you send a message, it goes to the AI provider you use, along with the character’s instructions. You can delete everything on the Profile page.'}
          </li>
          {!isPublicPreview && <li>
            <span className="font-medium text-foreground">Use your own key, or the free demo when it is on.</span>{' '}
            The demo has daily limits. Chat Setup shows what is available.
          </li>}
        </ul>

        <p className="text-xs text-muted-foreground mb-5 leading-relaxed">
          By continuing you acknowledge our{' '}
          <Link href="/legal/privacy" onClick={dismiss} className="underline hover:text-foreground">privacy policy</Link>,{' '}
          <Link href="/legal/terms" onClick={dismiss} className="underline hover:text-foreground">terms of use</Link>, and{' '}
          <Link href="/legal/responsible-use" onClick={dismiss} className="underline hover:text-foreground">responsible-use guidance</Link>.
        </p>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={dismiss}
            data-autofocus
            className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 transition-opacity"
          >
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
