# Deployment roadmap: free and paid

Nothing here has been done. No hosting, database, provider account, or domain exists, and none is needed to use or test the app: see [Local environment](LOCAL_ENVIRONMENT.md). Prices and limits were checked on 2026-12-28, so check them again before relying on them.

## What runs where

| Part | On your computer | Hosted for free | Needs payment |
| --- | --- | --- | --- |
| Pages, questionnaires, profiles, personas, exports | Yes | Yes | No |
| Chat with a local model | Yes | Yes, but only for visitors who run their own model | No |
| Chat with a visitor's own key | Yes | Yes | The visitor pays the provider |
| A shared demo for testers | Rehearsal, with your local model | Possible within a small free quota | For more than a handful of testers |
| Invitations, sessions, limits | Yes, with the local stand-in | Yes, with Upstash's free plan | Only at high volume |
| Evaluation and scenarios | Yes | Not applicable | No |

A hosted site cannot use the model on your computer to answer other people. Opening your computer to the internet for that is not recommended.

## Stages

### 0. Local (now, $0)

Use `npm run local -- start`. Nothing leaves the computer.

### 1. Hosted, no shared key ($0)

The site is online, and each visitor brings a key or a local model. It needs no provider account and no database, and cannot create a model bill for you.

- **Good for:** checking the site on real devices, and showing technically confident people.
- **Limit:** most people have neither a key nor a local model, so they can take the questionnaires and build personas but not chat.

### 2. Private beta on a free model quota ($0, a few testers)

Adds Upstash and a provider's free plan, with personal invitations.

- **Limit:** Groq's free plan allows about 100 requests a day in total and 8,000 tokens a minute. That is about five testers sending 20 messages each.
- **Privacy:** testers' messages and persona instructions go to the provider. They can include political and religious views, so tell testers first.
- **Avoid Gemini's free plan** for this. Google may use that content to improve its products.

### 3. Private beta with a small budget (about $5 a month)

The same setup with billing on. The daily and monthly limits apply, along with a hard limit in the provider's dashboard. A typical message costs about $0.0011 with GPT-OSS 120B on Groq, so $5 covers roughly 4,500 messages.

### 4. Public or commercial (from about $20 a month, plus usage)

Vercel's free plan is for [personal, non-commercial use](https://vercel.com/legal/terms), so earning money from the project means its Pro plan or another host. A domain is extra. Get the privacy page and terms reviewed first.

## Free hosting options

| Host | Free plan | Work needed | Watch for |
| --- | --- | --- | --- |
| Vercel Hobby | Yes, non-commercial | None. The app is a standard Next.js project | Password protection for the whole site is a paid extra |
| Cloudflare Workers | [100,000 requests a day](https://developers.cloudflare.com/workers/platform/limits/) | The [OpenNext adapter](https://opennext.js.org/cloudflare), and a replacement for the visitor-address header the limits rely on | 10 ms of processor time per request and a 3 MiB size limit. Not tried with this app |

**Suggestion:** Vercel Hobby while the project earns nothing.

| Service | Free plan | Data it sees |
| --- | --- | --- |
| [Upstash Redis](https://upstash.com/pricing/redis) | 500,000 commands a month; a demo message uses about 20 | Counters, hashed addresses, fingerprints of codes. No messages |
| Host | See above | Network addresses, request times, and messages in transit |
| Model provider | Varies | Messages and persona instructions |

## Would a paid model be better?

**Not measured.** No paid model was run, because that would cost money. What is known:

- The local results in [Evaluation](EVALUATION.md) show that a 12B model already follows personas clearly, so personality is not the reason to pay.
- A hosted model needs no download, no spare memory, and no computer of your own. For testers, that is the real advantage.
- To find out, run the same evaluation against a paid model with a fixed small budget, and compare it with the saved baseline. The suite talks to LM Studio today, so it would need a small addition to send a key.

## Moving from local to a hosted beta

1. Rehearse with `npm run local -- start --demo`, and run `npm run scenarios`.
2. Follow the [private beta checklist](PRIVATE_BETA_CHECKLIST.md). It covers accounts, variables, checks, and what to do when something goes wrong.
3. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` to the hosted store. The app's code does not change.
4. Leave `DEMO_LOCAL_MODEL`, `LOCAL_AI_BASE_URL`, and `ALLOW_LOCAL_LLM_PROXY` unset.
5. Create the invitations again. Local ones are not copied.
6. Profiles stay in each browser. To move yours, export it from the Profile page and import it on the hosted site.
7. Try the hosted provider with the crisis and persona checks yourself before inviting anyone. Everything so far was tested with local models.
