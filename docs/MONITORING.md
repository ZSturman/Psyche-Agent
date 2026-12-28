# Monitoring & Observability

PsycheAgent ships local-first, so the observability surface is intentionally
minimal. This document is the operator runbook — none of the steps below are
required to run the app, and none of them collect PII.

## Built-in (already wired)

### Vercel Web Analytics
- Wired in `src/app/layout.tsx` via `@vercel/analytics/next`.
- Cookie-free, anonymous, GDPR-friendly.
- Custom events need a Pro plan; Hobby counts page views only.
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
- `/api/chat` logs one JSON line per event with no message content. View them in the
  Vercel dashboard under **Logs** for the deployment.
- The client IP is logged as a shortened, salted SHA-256 hash. The app does not
  log raw IPs, but the hosting platform keeps its own request logs.

| Event | Meaning |
| --- | --- |
| `chat_request`, `chat_response` | A request started or finished, with timing and token usage |
| `demo_denied_budget` | A spending or total message limit was reached |
| `demo_denied_visitor_limit` | One visitor used their daily messages |
| `demo_denied_unavailable` | Spending could not be counted. Check Redis. |
| `demo_code_rejected` | A demo message without a valid session |
| `rate_limit_burst`, `rate_limit_daily` | A visitor hit a rate limit |
| `chat_upstream_status` with `model_unavailable` | A provider retired a model. Update `src/lib/models.ts`. |
| `chat_upstream_status` with `demo_unavailable` | The provider refused the demo key |

### Demo spending

In Redis, `psyche:demo:usd:YYYY-MM-DD` and `psyche:demo:usd:YYYY-MM` hold the
totals in millionths of a dollar. Compare them with the provider's usage page
weekly. The provider's page is the authority on cost.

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
