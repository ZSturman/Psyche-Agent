# Security and threat model

How PsycheAgent protects its API routes, visitors' keys, and the operator's budget. The [privacy page](../src/app/legal/privacy/page.tsx) describes the same behavior to visitors: if you change one, change the other. To report a vulnerability, see [`SECURITY.md`](../SECURITY.md).

## Overview

There are no accounts, and the server keeps no messages or profiles. Its only state is counters, invitations, and demo sessions, all of which expire.

| Route | Purpose |
| --- | --- |
| `GET /api/chat` | Models, and whether the demo is available |
| `POST /api/chat` | Passes a conversation to a provider and streams the reply |
| `POST /api/probe` | Lists the models on a custom server |
| `POST`, `DELETE /api/session` | Exchanges an access code for a session, or ends it |

| Mode | Whose key | Who pays |
| --- | --- | --- |
| Free demo | Server environment variable | Operator, within the limits below |
| Own key | Browser storage, sent with each request, never stored or logged by the server | Visitor |
| Local server | Optional | Nobody. On a hosted copy the browser contacts the server itself. |

## Threats and defences

| Threat | Defence |
| --- | --- |
| Someone runs up the operator's bill | Daily and monthly dollar limits. The worst-case cost is reserved **before** the provider is called and corrected afterwards, so simultaneous requests cannot slip past. If the total cannot be counted, the demo refuses. |
| One visitor uses the whole demo | 20 demo messages a day, counted per invitation or, without one, per network address. Also 20 requests per 5 minutes and 100 a day in all modes, except when people use their own copy with their own local model. An IPv6 /64 counts as one visitor. |
| Strangers use the demo in a private beta | Personal invitations (`DEMO_INVITES`) with a use limit, an expiry date, and revocation, or one shared `DEMO_ACCESS_CODE`. Ten attempts per 10 minutes. |
| A script in the page steals demo access | The session is an `HttpOnly`, `SameSite=Strict` cookie, limited to `/api` and `Secure` over HTTPS. The code itself is not kept in the browser. |
| The store leaks | Only SHA-256 fingerprints of invitation codes and session tokens are stored. Codes have 78 bits of randomness, so they cannot be guessed from a fingerprint. |
| Oversized requests | Body 256 KB (measured, not trusted from the header), 40 messages, 8,000 characters each, 60,000 in total. Demo: 14,000 characters in, 1,500 tokens out. |
| Another website uses the API | Origin must be the site itself, its own Vercel addresses, or `ALLOWED_ORIGINS`. In production, demo requests must send an Origin. |
| An expensive or unknown model is requested | Only models in the catalog. The demo ignores the requested model and uses its own. |
| The server is tricked into calling internal addresses | Custom servers are limited to `ALLOWED_LLM_HOSTS`. Private addresses work only when the app runs on the user's own computer, never on Vercel. Redirects are not followed. |
| Keys or messages leak through logs or errors | Logs hold provider, model, counts, timing, token usage, and a hashed IP address. Provider error text is used to choose a message and is never passed on. No key is placed in a URL. |
| Script injection steals a saved key | React escaping, no HTML rendering of replies, and a content security policy that limits where the page can connect. |
| A model shows its private notes, or the instructions it was given | Every reply is filtered before it is drawn or saved, whatever the provider. Marked notes are cut out. A reply that reads like unmarked notes, or repeats 14 words in a row of the instructions, is not shown; the visitor can ask again. |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |

## Known limits

- **There are no accounts.** An invitation shows that someone has a code, not who they are. The Origin check stops other websites, not scripts, which can send any Origin. The spending limits are what bound that.
- **Someone with many IP addresses** can use up the demo for everyone. They cannot push it past the spending limit.
- **Limits rely on correct prices** in `src/lib/models.ts`. Also set a limit in the provider's dashboard.
- **An interrupted reply keeps its full reservation**, so the counter can read higher than the real cost, not lower.
- **Limits for people using their own key fall back to memory** if Redis is missing or down, and are then loose on serverless hosting.
- **The content security policy allows inline scripts**, because the pages are static and Next.js needs them. It also allows connections to `localhost`, for local models.
- **Every normal command listens on this computer only**: `npm run dev`, `npm run start`, `npm run local`, and the test servers. `npm run start:network` is the one exception, for [trying a real phone](DEVICE_TESTS.md). While it runs, anyone on the same network can use the app and, if you allowed it, your model.
- **`DEMO_ONLY=true` closes every way to a model except the demo's own**, and the demo then stays off unless invitations or an access code are set. `npm run demo:check -- file` checks a set of settings before you deploy it.
- **Keys in the browser are not encrypted.** Anyone with access to the device or a malicious extension can read them.
- **Crisis detection can fail.** The model is asked a separate question about safety before each reply, and a list of phrases in the browser is the backup. Both miss messages: see [Safety checks](EVALUATION.md#safety-checks). With a model that answers the question badly, or not at all, only the phrases remain, and they miss most indirect messages.
- **A visitor can write text aimed at the safety question.** It can only turn their own support box on or off.
- **The private-notes filter reads wording.** Notes that carry no marks and do not sound like notes would be shown. Instructions put into other words or another language would be too. They hold no secrets: anyone can read a persona's instructions under **Prompt**, and the safety rules are in the public code.
- **The result of the safety question** adds a short reminder to the model in that request, and sizes the support box. It stays in the open page's memory. It is not saved or logged.
- **Persona instructions come from the browser**, so a visitor can write their own. The safety rules are added on the server, after them.

## Secrets

- Keep keys in the host's secret storage or `.env.local`, which Git ignores. Only variables starting with `NEXT_PUBLIC_` reach the browser. Never put a secret in one.
- Use a separate provider key for this site, with its own limit, and replace it if it may have been seen.
- Scan before pushing: `gitleaks git --redact .` ([gitleaks](https://github.com/gitleaks/gitleaks), free). On 2026-12-28, version 8.30.1 checked every commit and found nothing. GitHub's secret scanning and push protection are also free for public repositories.

## Verification

`tests/lib/chat-route.test.ts`, `demo-budget.test.ts`, `providers.test.ts`, `origin.test.ts`, and `chat-policy.test.ts`, and `local-stack.test.ts` cover the table above without calling a provider. The [beta checklist](PRIVATE_BETA_CHECKLIST.md) lists what to check on a real deployment.
