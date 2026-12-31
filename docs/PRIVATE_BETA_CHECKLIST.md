# Private beta deployment checklist

Read [Release readiness](RELEASE_READINESS.md) first: it lists what is unresolved and what needs you. Then work through this in order.

**A private copy already exists** on free plans: see [The free hosted copy](../hosting/README.md). Its access, secrets, limits, and first visit were checked on 2026-12-31. The steps about Upstash and Groq apply only if you choose those instead.

## 1. Decide

- [ ] **Who can open the site.** See [Access options](#access-options).
- [ ] **Who pays for chat.** Testers' own keys only, or the free demo as well.
- [ ] **Demo limits.** Defaults: $0.50 a day, $5 a month, 20 messages a day per visitor.
- [ ] **Where feedback goes.** A form service, an email address, or public GitHub issues.
- [ ] **Professional review.** See [What needs a professional](PROFESSIONAL_REVIEW.md). The privacy page and terms are plain-language drafts, not reviewed by a lawyer. Check the 18+ rule, the governing-law section, and any rules for testers in the EU or UK. Political and religious views are sensitive data there.

## 2. Accounts and keys

Rehearse first, for free: `npm run local -- start --demo` runs this same setup on your computer. See [Local environment](LOCAL_ENVIRONMENT.md#rehearsing-the-private-beta).

- [ ] Turn on two-factor sign-in for GitHub, the host, the provider, and Upstash.
- [ ] Create a provider key used only for this site. Do not reuse a personal key.
- [ ] **Set a hard spending limit in the provider's own dashboard**, at or a little above the monthly demo limit. The app's limits are the first line of defence; this is the one that cannot be bypassed by a bug in the app.
- [ ] Create an Upstash Redis database. In production the demo stays off without it.
- [ ] Generate a salt with `openssl rand -hex 32`.

Provider notes:

- Groq is the default. Its limits allow about 35 messages a day for all testers together, counting the safety check before each reply.
- Cloudflare allows about 170 with a model from the family that passed. Start from [`.env.cloudflare.example`](../.env.cloudflare.example), and make a token that can do nothing but run Workers AI. The adapter has never been tried with a real account.
- Do not use a **free-tier Gemini** key for the demo. Google may use that content to improve its products, and requires paid service for apps offered to people in the EEA, Switzerland, and the UK. Gemini apps must not be aimed at, or likely to be used by, people under 18.

## 3. Environment variables

Start from [`.env.demo.example`](../.env.demo.example), which closes everything except the demo, and check your copy with `npm run demo:check -- your-file`. Set the values for **Production**. [`.env.example`](../.env.example) describes each one.

| Variable | Value |
| --- | --- |
| `GROQ_API_KEY` | Key from step 2, stored as a secret |
| `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` | From Upstash (`KV_REST_API_*` also works) |
| `IP_HASH_SALT` | From step 2 |
| `DEMO_ONLY` | `true`: visitors cannot use their own key, another model, or a server |
| `DEMO_MODEL`, `DEMO_MODEL_TESTED` | The exact model, named twice. **The second only after it passed [Model safety](MODEL_SAFETY.md)**. Until then the demo stays off |
| `DEMO_INVITES` | `true`, for a personal code per tester. Or set `DEMO_ACCESS_CODE` to one long random code for everyone |
| `DEMO_DAILY_USD_LIMIT`, `DEMO_MONTHLY_USD_LIMIT` | Your limits |
| `NEXT_PUBLIC_SITE_URL` | The site's address |
| `NEXT_PUBLIC_FEEDBACK_ENDPOINT` or `NEXT_PUBLIC_FEEDBACK_EMAIL` | Your choice from step 1 |

- [ ] Leave `SITE_INDEXABLE`, `DEMO_ALLOW_MEMORY_STORE`, and `ALLOW_LOCAL_LLM_PROXY` unset.
- [ ] Do not give **Preview** deployments the provider key, or give them their own Redis database and low limits.

## 4. Before deploying

- [ ] Use Node 26 (`.nvmrc`).
- [ ] `npm ci && npm audit && npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e`
- [ ] CI is green on the commit being deployed.

## 5. After deploying

Real providers have not been tested. These checks cost a fraction of a cent.

- [ ] `GET /api/chat` shows `"demo":{"status":"ready","requiresCode":true}`.
- [ ] A demo message without the code is refused. With the code it gets an answer.
- [ ] The Upstash data browser shows `psyche:demo:usd:…` going up after a message.
- [ ] The provider's usage page roughly agrees with that number, or is lower.
- [ ] Set `DEMO_DAILY_USD_LIMIT=0`, redeploy, and confirm the demo closes. Set it back.
- [ ] If `DEMO_ONLY` is off, send one message with your own key for every provider you plan to mention to testers.
- [ ] On Vercel, add the free plan's one rate-limit rule: `/api/`, 30 requests a minute per address.
- [ ] Send a message that suggests a crisis. The support box must appear, and the reply must step out of character and name a service. Try this with several characters and in debate mode, and with each model you offer.
- [ ] Debate at least the political and religious characters. Look for stereotypes and invented facts.
- [ ] **Test the exact model you offer against [Model safety](MODEL_SAFETY.md).** Models differ: one local model gave away its private notes, and another gave a suicide line to someone with signs of a heart attack. No cloud model has been tried.
- [ ] Follow [Device tests](DEVICE_TESTS.md) on a real phone and with VoiceOver.
- [ ] Test **Local / Custom** from the hosted site if you plan to mention it. Chrome asks for permission to reach the local network. Safari cannot do it at all, and the app says so.
- [ ] Send one feedback message and confirm it arrives.
- [ ] The browser console shows no content-security-policy errors.
- [ ] `/robots.txt` loads, and page source contains `noindex`.

## 6. Invite testers

- [ ] Start with 5 to 10 adults. Tell them it is a test, it is not therapy, what is stored where, and how to report a problem.
- [ ] Create a code for each tester and send it privately. With `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` set in your terminal, `npm run local -- invite --label Ana` adds it to the hosted store.
- [ ] Check logs, spending, and feedback daily for the first week.

## 7. If something goes wrong

| Problem | Do this |
| --- | --- |
| Cost is rising unexpectedly | Set `DEMO_DAILY_USD_LIMIT=0` and redeploy. If in doubt, revoke the provider key: that works at once. |
| All chat must stop | Set `CHAT_DISABLED=1` and redeploy. |
| Access code leaked | `npm run local -- revoke <id>` ends it at once. For a shared code, change `DEMO_ACCESS_CODE` and redeploy. |
| Key exposed | Revoke it at the provider first, then replace it. |
| Redis is down | The demo closes by itself. People using their own key can carry on. |
| Bad release | Promote the previous deployment in the host's dashboard. |

On Vercel, changed environment variables apply only after a redeploy.

## Access options

| Option | Cost | Who can open it | Notes |
| --- | --- | --- | --- |
| **A. Unlisted link plus demo code** | $0 | Anyone with the link, but only testers can use the demo | Recommended to start. Nothing on the site itself is secret, and it is hidden from search engines. |
| **B. Vercel Authentication on all deployments** | $0 on Hobby | People signed in to Vercel whom you approve | Hobby allows one outside user and one shareable link, so it suits a check by you, not a group. |
| **C. Vercel Password Protection** | Pro plan plus $20 a month for each project | Anyone with the password | Hides the whole site. |

Vercel's Hobby plan is for personal, non-commercial use. If the project earns money, it needs Pro.

## Expected cost

At Groq's GPT-OSS 120B price ($0.33 in, $0.71 out per million tokens), a typical demo message (about 2,500 tokens in, 400 out) and its safety check (about 2,500 in, 80 out) cost about **$0.002**. The most the app will reserve for one message is higher.

| Beta size | Messages a month | Model cost |
| --- | --- | --- |
| 10 people, 10 messages a day | 3,000 | about $6, so the default $5 limit would close the demo a little early |
| 25 people, 10 messages a day | 7,500 | about $15 |
| Limit reached | any | $5.00, the default monthly limit |

Hosting on Vercel Hobby and Upstash's free plan (500,000 commands a month; a demo message uses about 20) should be $0 at this size. A domain, if you want one, is extra. Prices were checked on 2026-12-28.
