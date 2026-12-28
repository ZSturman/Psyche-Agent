# Security and threat model

How PsycheAgent protects its API routes, visitors' keys, and the operator's budget. The [privacy page](../src/app/legal/privacy/page.tsx) describes the same behavior to visitors: if you change one, change the other. To report a vulnerability, see [`SECURITY.md`](../SECURITY.md).

## Overview

There are no accounts, and the server keeps no messages or profiles. Its only state is counters that expire.

| Route | Purpose |
| --- | --- |
| `GET /api/chat` | Models, and whether the demo is available |
| `POST /api/chat` | Passes a conversation to a provider and streams the reply |
| `POST /api/probe` | Lists the models on a custom server |

| Mode | Whose key | Who pays |
| --- | --- | --- |
| Free demo | Server environment variable | Operator, within the limits below |
| Own key | Browser storage, sent with each request, never stored or logged by the server | Visitor |
| Local server | Optional | Nobody. On a hosted copy the browser contacts the server itself. |

## Threats and defences

| Threat | Defence |
| --- | --- |
| Someone runs up the operator's bill | Daily and monthly dollar limits. The worst-case cost is reserved **before** the provider is called and corrected afterwards, so simultaneous requests cannot slip past. If the total cannot be counted, the demo refuses. |
| One visitor uses the whole demo | 20 demo messages a day, plus 20 requests per 5 minutes and 100 a day in all modes. An IPv6 /64 counts as one visitor. |
| Strangers use the demo in a private beta | `DEMO_ACCESS_CODE`, compared in constant time. |
| Oversized requests | Body 256 KB (measured, not trusted from the header), 40 messages, 8,000 characters each, 60,000 in total. Demo: 14,000 characters in, 1,500 tokens out. |
| Another website uses the API | Origin must be the site itself, its own Vercel addresses, or `ALLOWED_ORIGINS`. In production, demo requests must send an Origin. |
| An expensive or unknown model is requested | Only models in the catalog. The demo ignores the requested model and uses its own. |
| The server is tricked into calling internal addresses | Custom servers are limited to `ALLOWED_LLM_HOSTS`. Private addresses work only when the app runs on the user's own computer, never on Vercel. Redirects are not followed. |
| Keys or messages leak through logs or errors | Logs hold provider, model, counts, timing, token usage, and a hashed IP address. Provider error text is used to choose a message and is never passed on. No key is placed in a URL. |
| Script injection steals a saved key | React escaping, no HTML rendering of replies, and a content security policy that limits where the page can connect. |
| Clickjacking | `frame-ancestors 'none'` and `X-Frame-Options: DENY`. |

## Known limits

- **There is no sign-in.** The Origin check stops other websites, not scripts, which can send any Origin. The spending limits are what bound that.
- **Someone with many IP addresses** can use up the demo for everyone. They cannot push it past the spending limit.
- **Limits rely on correct prices** in `src/lib/models.ts`. Also set a limit in the provider's dashboard.
- **An interrupted reply keeps its full reservation**, so the counter can read higher than the real cost, not lower.
- **Limits for people using their own key fall back to memory** if Redis is missing or down, and are then loose on serverless hosting.
- **The content security policy allows inline scripts**, because the pages are static and Next.js needs them. It also allows connections to `localhost`, for local models.
- **Keys in the browser are not encrypted.** Anyone with access to the device or a malicious extension can read them.
- **Crisis detection is a list of phrases** in the browser. It misses things. The model's instructions are a second layer, and models can ignore instructions.
- **Persona instructions come from the browser**, so a visitor can write their own. The safety rules are added on the server, after them.

## Secrets

- Keep keys in the host's secret storage or `.env.local`, which Git ignores. Only variables starting with `NEXT_PUBLIC_` reach the browser. Never put a secret in one.
- Use a separate provider key for this site, with its own limit, and replace it if it may have been seen.
- If you add a secret scanner, GitHub's secret scanning and push protection are free for public repositories.

## Verification

`tests/lib/chat-route.test.ts`, `demo-budget.test.ts`, `providers.test.ts`, `origin.test.ts`, and `chat-policy.test.ts` cover the table above without calling a provider. The [beta checklist](PRIVATE_BETA_CHECKLIST.md) lists what to check on a real deployment.
