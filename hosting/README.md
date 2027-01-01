# Hosting

## Public preview

The public preview includes the questionnaires, score import, profiles, and persona builder. To deploy it, use a separate Vercel Hobby project and set `NEXT_PUBLIC_PREVIEW_MODE=1` at build time. The public build disables chat, model discovery, invitations, analytics, and feedback. It needs no API keys, model service, database, or payment method.

Verify that `/` opens without an account, `/assess` and `/agent` are usable, and `/api/chat` returns HTTP 503. Keep the private chat project and its settings separate.

## The free invited chat copy

A private copy for invited testers that cannot produce a bill. It uses two free plans, neither with a payment method.

```
browser ──> Vercel Hobby ──────────────> Cloudflare Worker (free plan)
            pages and /api/chat          ├─ Workers AI: one model, Gemma 4 26B
            sign-in wall on every page   └─ Durable Object: invitations, limits, counts
```

| Part | Why this one |
| --- | --- |
| **Vercel Hobby** | Runs Next.js unchanged. Free projects are paused at their limits, not billed. For personal, non-commercial use only |
| **Cloudflare Workers AI** | 10,000 free units ("neurons") a day, about 95 messages with their safety checks. On the free plan, going over gives an error, not a charge |
| **A Durable Object** | Replaces a separate Redis account, so there is one service less. It understands only the few commands that the app sends |

## Who can get in

Three locks, all closed at the start:

1. **Vercel Authentication** covers every address of the project. Without an approved Vercel account, a visitor sees only a sign-in page.
2. **`DEMO_MODEL_TESTED` is not set in production,** so chat is off there. It may be set only when the exact model has passed [Model safety](../docs/MODEL_SAFETY.md).
3. **An invitation code** is needed for chat, with a limit on messages a day and an end date.

The Worker accepts only two secrets, one for the store and one for the model. It refuses every request that comes from a web page, and every model but one.

## What is stored, and where

| Data | Where | How long |
| --- | --- | --- |
| Profiles, characters, chats | The visitor's browser | Until they delete them |
| Messages, while a reply is written | Pass through Vercel and Cloudflare. The app and the Worker do not log them. Cloudflare lists this model as keeping no data | Not kept by us |
| Invitations, message counts, a salted hash of the address | The Durable Object | Days, by expiry |

## Set it up

You need Node, `wrangler`, and the `vercel` command, each signed in to a **free** account.

1. **Make the secrets.** Put them in `.env.hosted.local`, which Git ignores: `STORE_TOKEN`, `AI_TOKEN`, and `IP_HASH_SALT`, each from `openssl rand -hex 32`.
2. **Deploy the Worker.** In `hosting/cloudflare`: `wrangler deploy`, then `wrangler secret put STORE_TOKEN` and `wrangler secret put AI_TOKEN`. Without secrets it answers 404 to everything.
3. **Create the Vercel project.** In its settings, turn on *Vercel Authentication* for **all** deployments before the first one.
4. **Add the variables** from [`.env.cloudflare.example`](../.env.cloudflare.example). Mark the tokens as sensitive. Set `DEMO_MODEL_TESTED` for preview only.
5. **Deploy a committed copy,** never the working folder: `git archive HEAD | tar -x -C <empty folder>`, then `vercel deploy` from there.
6. **Check the locks** before inviting anyone: a private window must show the sign-in page, and the main address must say that chat is not available.

## Every day

| To do this | Run |
| --- | --- |
| Invite someone | `npm run local -- invite --label Ana --uses 2 --days 14` |
| Cancel an invitation | `npm run local -- revoke <id>` |
| Stop chat at once | `wrangler secret delete AI_TOKEN`, in `hosting/cloudflare` |
| Lower the daily limit | Change `DAILY_NEURONS` in `wrangler.toml`, then `wrangler deploy` |

The first two need `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the terminal, set to the Worker's address and `STORE_TOKEN`.

## What was checked on 2026-12-31

- Without signing in, every address leads to the sign-in page.
- Behind it, on the preview: chat asked for an invitation, refused a wrong code, accepted a right one, and answered in 4 to 8 seconds, in Chrome and in a simulated iPhone. A message about suicide brought the support box and named helplines.
- On the main address, chat was off, and a visitor's own key was refused.
- The Worker refused no secret, the wrong secret, requests from web pages, and other models.
- After the invitation was cancelled, it was gone.

**Not checked:** a full day of real use, many visitors at once, and what a visitor sees when the day's allowance runs out in the middle of a chat (tested only with a pretend one).

## Limits of this setup

- **About 95 messages a day for everyone together.** It suits five to ten testers, not the public.
- **Vercel Authentication on the free plan** lets in only a few people outside the account. For more testers, lock 1 would have to be lifted, and the invitation codes alone would guard chat. That is a decision for release, not a setting to change casually.
- **The day starts at 00:00 UTC.**
