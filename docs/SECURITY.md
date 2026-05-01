# Security & Threat Model

This document describes how PsycheAgent's `/api/chat` endpoint defends against the common abuse patterns that anonymous, unauthenticated chat proxies face. It is also the contract the privacy policy describes — if behavior here changes, the privacy policy must be updated.

For coordinated disclosure of vulnerabilities, see `SECURITY.md` at the repository root.

## What `/api/chat` Is

`/api/chat` is a thin streaming proxy from this app's UI to an LLM provider. It does **not** persist messages, store profiles, or hold sessions. Its only state is short-lived rate-limit counters.

There are two credential modes:

| Mode | Key source | Counts against operator's spend? |
| --- | --- | --- |
| App key | Server environment variable | Yes |
| BYOK | Sent in the request body, never persisted server-side | No |

## Threat Model

| Threat | Who tries it | Mitigation |
| --- | --- | --- |
| **App-key drain** — an attacker burns the operator's provider credits via repeated calls. | Anonymous attacker, scraper, abusive script | Per-IP rate limit (burst + daily) + global daily ceiling on app-key calls + app-key allow-listed to a small set of providers (default: Groq only). |
| **Prompt-injection-as-DoS** — sending huge messages to maximize token consumption. | Same | Hard caps: `MAX_MESSAGES = 40`, `MAX_MESSAGE_CHARS = 8 KB`, `MAX_TOTAL_CHARS = 60 KB`, `MAX_BODY_BYTES = 256 KB`. |
| **Slowloris / hanging connections** — keeping streams open to exhaust serverless function slots. | Same | Client `AbortSignal` is propagated to the upstream provider fetch. When the client disconnects, the upstream call is cancelled, so we stop paying for tokens. Vercel's per-invocation timeout is the outer ceiling. |
| **Cross-origin embedding** — another site iframes or fetches our endpoint to launder traffic through our keys. | Operator of a different domain | Same-origin guard: requests with an Origin header that is neither same-origin, on the configured allow-list, on `*.vercel.app`, nor `localhost` are rejected with 403. |
| **Model abuse** — coercing the proxy into calling unintended or unsupported models. | Same | Per-provider model allow-list derived from the canonical model registry. Requests for models not on the list are rejected with 400. |
| **Provider abuse** — sending requests against a provider not approved for app-key use. | Same | App-key calls are restricted to providers in `APP_KEY_PROVIDERS` (default: `groq`). BYOK passthrough still works for any provider. |
| **Log leakage** — message content ending up in observability tooling. | Operator misconfiguration | The structured logger logs only provider, model, ip-hash (salted SHA-256 prefix), message count, byok flag, and a short hash of the system prompt. **Message content is never logged.** |
| **IP-PII retention** — storing raw client IPs as identifiers. | Same | IPs are hashed with a salt (`IP_HASH_SALT` env var, falls back to a per-process random) and truncated to 8 bytes before any logging or rate-limit key construction. |
| **Emergency need to take chat offline** — runaway cost, vendor incident. | Operator | `CHAT_DISABLED=1` env var returns 503 from POST. Toggle in Vercel project settings; takes effect on next invocation. |

## What Is **Not** Mitigated Here

- **Provider-side abuse policies.** The downstream provider (OpenAI, Anthropic, Groq, Mistral, Google) enforces its own content policies. We do not pre-filter messages.
- **Determined attackers across many IPs.** Per-IP rate limiting raises cost but does not stop a botnet. The global daily ceiling is the backstop for that scenario.
- **BYOK key safety.** When a visitor pastes their own key, it lives in browser localStorage and is sent to our server only to be forwarded to the provider. We never log it. We do not protect it from XSS in the user's own browser; that is the visitor's responsibility.

## Configuration Reference

| Env var | Effect | Default |
| --- | --- | --- |
| `CHAT_DISABLED` | `1` returns 503 from POST. | unset |
| `APP_KEY_PROVIDERS` | Comma-separated list of providers eligible for app-key use. | `groq` |
| `APP_KEY_DAILY_CEILING` | Max app-key calls per UTC day across all visitors. | `1000` |
| `ALLOWED_ORIGINS` | Comma-separated explicit origin allow-list. `*.vercel.app` and `localhost` are always allowed. | unset |
| `IP_HASH_SALT` | Stable salt for IP hashing across deploys. | per-process random |
| `UPSTASH_REDIS_REST_URL` | Upstash Redis REST endpoint for rate-limit and daily-counter state. | unset → in-memory fallback |
| `UPSTASH_REDIS_REST_TOKEN` | Upstash Redis REST token. | unset → in-memory fallback |
| `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` / `GROQ_API_KEY` / `MISTRAL_API_KEY` / `GOOGLE_API_KEY` | Provider keys. Only those in `APP_KEY_PROVIDERS` are exposed as app-keys; all are honored as BYOK fallback if a visitor doesn't paste one. | unset |

## Verification

Phase 1 acceptance is verified by these manual checks:

1. `curl -X POST` 100 times in a tight loop from one IP → rate limit kicks in within 20 calls and returns 429 with `Retry-After`.
2. POST a 1 MB body → 413.
3. POST with `model: "definitely-not-real"` → 400.
4. POST with `Origin: https://evil.example` → 403.
5. Set `CHAT_DISABLED=1`, POST → 503.
6. Disconnect mid-stream (close tab during response) → server logs `chat_aborted`, no further upstream tokens consumed.
