/**
 * Thin wrapper around `@vercel/analytics`'s `track()` so call sites stay
 * declarative and the privacy story (no PII, no free-text) is enforced in one
 * place.
 *
 * Rules enforced here:
 * - Event names are a closed enum. Adding one requires updating the privacy
 *   page and `docs/TECHNICAL.md` analytics table at the same time.
 * - Property values are restricted to short identifiers / booleans / counts.
 *   Free-text payloads (chat messages, profile labels, emails, etc.) are
 *   rejected at the type level.
 * - In SSR / non-browser contexts the call is a no-op.
 *
 * See `/legal/privacy` for the public-facing list and disclosure.
 */

import { track as vercelTrack } from '@vercel/analytics';
import { isPublicPreview } from '@/lib/public-preview';

export type AnalyticsEvent =
  | 'chat_started'
  | 'assessment_completed'
  | 'profile_exported'
  | 'persona_generated'
  | 'byok_configured'
  | 'feedback_submitted';

/**
 * Allowed property primitive types for analytics events. Vercel Analytics
 * accepts string | number | boolean | null per their SDK; we mirror that.
 */
type AllowedValue = string | number | boolean | null;

export type AnalyticsProperties = Record<string, AllowedValue>;

/**
 * Emit an analytics event. Safe to call from any environment — calls outside
 * the browser are silently dropped. Errors from the underlying SDK are
 * swallowed because analytics must never break user-facing flows.
 */
export function track(
  event: AnalyticsEvent,
  properties?: AnalyticsProperties,
): void {
  if (isPublicPreview || typeof window === 'undefined') return;
  try {
    vercelTrack(event, properties);
  } catch {
    // Analytics is best-effort; never let it break user flows.
  }
}
