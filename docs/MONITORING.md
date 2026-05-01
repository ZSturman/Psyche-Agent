# Monitoring & Observability

PsycheAgent ships local-first, so the observability surface is intentionally
minimal. This document is the operator runbook — none of the steps below are
required to run the app, and none of them collect PII.

## Built-in (already wired)

### Vercel Web Analytics
- Wired in `src/app/layout.tsx` via `@vercel/analytics/next`.
- Cookie-free, anonymous, GDPR-friendly.
- Custom event list and emission rules: see [`docs/TECHNICAL.md`](./TECHNICAL.md#analytics).
- Event call-site wrapper: `src/lib/analytics.ts`.
- Public disclosure: [`/legal/privacy`](../src/app/legal/privacy/page.tsx).
- Enabled automatically in production deploys on Vercel; no-op locally.

### Vercel Speed Insights
- Wired in `src/app/layout.tsx` via `@vercel/speed-insights/next`.
- Reports Core Web Vitals (LCP, INP, CLS) per page.
- Cookie-free.
- Free tier: included with the Vercel hobby plan.

### Vercel platform logs
- Server-side rate-limit decisions and `/api/chat` errors are logged via
  `console.log` / `console.error` (no message content). View them in the
  Vercel dashboard under **Logs** for the deployment.
- The system prompt fingerprint logged is a 6-byte SHA-256 prefix; the
  client IP is logged as a salted SHA-256 hash. No raw IPs.

## External (manual, optional)

### UptimeRobot
1. Create a free UptimeRobot account.
2. Add an **HTTP(s)** monitor for the production URL (`https://<your-domain>/`).
3. Add a second **HTTP(s)** monitor for `https://<your-domain>/api/chat` —
   this endpoint accepts `GET` and returns the runtime config JSON, so a 200
   response means the app is healthy.
4. Interval: 5 minutes (free tier minimum).
5. Alert contact: email or whatever channel you prefer.
6. Free tier covers 50 monitors — two is plenty.

### Sentry (deferred)
Sentry was scoped in the launch plan but **deferred**:
- Vercel logs cover the soft-launch error volume.
- Sentry's `beforeSend` scrubbing for psychometric content + message content
  is non-trivial to get right and the privacy story is cleaner without it.
- Revisit if `/api/chat` error rate exceeds ~1% in Vercel logs over a week.

If reintroduced, install `@sentry/nextjs`, wire `sentry.client.config.ts` and
`sentry.server.config.ts`, set `tracesSampleRate: 0.1`, and configure
`beforeSend` to drop request bodies and any property whose key contains
`message`, `content`, `apiKey`, or `email`. Update `/legal/privacy` in the
same change.

### Status page
Skipped for soft launch. The Vercel deployment dashboard plus UptimeRobot's
public status link is sufficient.

## Verifying analytics in production

1. Deploy the app to Vercel.
2. Visit `/`. After ~30 seconds the **Analytics** tab in the Vercel project
   should show one page view.
3. Send a chat message. After ~1 minute the **Custom events** view should
   show `chat_started`.
4. If events do not appear: check that the deployment is on a Pro/Hobby
   project with Analytics enabled in the project settings, and that no
   ad blocker is interfering with the test browser.
