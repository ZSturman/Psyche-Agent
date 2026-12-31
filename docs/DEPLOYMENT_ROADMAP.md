# Deployment roadmap: free and paid

Nothing here has been done. No hosting, database, provider account, or domain exists, and none is needed to use or test the app: see [Local environment](LOCAL_ENVIRONMENT.md). Prices and limits were read from the providers' own pages on 2026-12-29 and 30, except where noted. They change often, so check them again before relying on them.

## The short version

| If you want to | Do this | Cost | What stands in the way |
| --- | --- | --- | --- |
| Use and improve it yourself | Stay local | $0 | Nothing |
| Let a few people you know try it with the model that passed | Run the app on your Mac and share **the app** over a private Tailscale network | $0 | Your approval. Your Mac must stay awake, and one or two people can chat at once |
| Let 5 to 10 testers use a website | Vercel Hobby, Upstash, and Cloudflare Workers AI with Gemma 4 26B | $0, about 170 messages a day in total | Your approval, three accounts, and **testing that model first**. It is related to the one that passed, but it is not the same |
| Open it to anyone, or earn money | A paid host and a small model budget | From about $20 a month, plus usage | Everything in [Release readiness](RELEASE_READINESS.md) |

## What runs where

| Part | On your computer | Hosted for free | Needs payment |
| --- | --- | --- | --- |
| Pages, questionnaires, profiles, personas, exports | Yes | Yes | No |
| Chat with a local model | Yes | Yes, but only for visitors who run their own model | No |
| Chat with a visitor's own key | Yes | Yes | The visitor pays the provider |
| A shared demo for testers | Rehearsal, with your local model | Possible within a small free quota | For more than a handful of testers |
| Invitations, sessions, limits | Yes, with the local stand-in | Yes, with Upstash's free plan | Only at high volume |
| Evaluation and scenarios | Yes | Not applicable | No |

A hosted site cannot use the model on your computer to answer other people unless you open a path to it. See [A private site with your own model](#a-private-site-with-your-own-model).

## Stages

### 0. Local (now, $0)

Use `npm run local -- start`. Nothing leaves the computer.

### 1. Hosted, no shared key ($0)

The site is online, and each visitor brings a key or a local model. It needs no provider account and no database, and cannot create a model bill for you.

- **Good for:** checking the site on real devices, and showing technically confident people.
- **Limit:** most people have neither a key nor a local model, so they can take the questionnaires and build personas but not chat.

### 2. Private beta on a free model quota ($0, a few testers)

Adds Upstash and a provider's free plan, with personal invitations.

- **Limit:** Groq's page lists 100 requests a day in total, 8,000 tokens a minute, and 200,000 tokens a day. Every message makes two requests, the safety check and the reply, and together they use about 5,500 tokens. The token limit runs out first, at **about 35 messages a day** for everyone together, and about one a minute. **Cloudflare allows more:** see [Cloudflare Workers AI](#cloudflare-workers-ai). The page did not clearly say which plan its table is for, so check the limits shown in the account.
- **Safety:** no cloud model has been tested. The demo stays off until you test one and name it in `DEMO_MODEL_TESTED`: see [Model safety](MODEL_SAFETY.md).
- **Setup:** start from [`.env.cloudflare.example`](../.env.cloudflare.example) or, for Groq, [`.env.demo.example`](../.env.demo.example) and check it with `npm run demo:check -- your-file`.
- **Privacy:** testers' messages and persona instructions go to the provider. They can include political and religious views, so tell testers first.
- **Avoid Gemini's free plan** for this. Google may use that content to improve its products.

### 3. Private beta with a small budget (about $5 a month)

The same setup with billing on. The daily and monthly limits apply, along with a hard limit in the provider's dashboard. A typical message, with its safety check, costs about $0.002 with GPT-OSS 120B on Groq, so $5 covers roughly 2,500 messages. With Gemma 4 26B on Cloudflare it is about $0.0007, or 7,000 messages.

### 4. Public or commercial (from about $20 a month, plus usage)

Vercel's free plan is for [personal, non-commercial use](https://vercel.com/legal/terms), so earning money from the project means its Pro plan or another host. A domain is extra. Get the privacy page and terms reviewed first.

## Free hosting

| Host | Lasts | Limits | Watch for |
| --- | --- | --- | --- |
| Vercel Hobby | Ongoing | [1 million requests, 4 hours of active processor time, and 100 GB a month](https://vercel.com/docs/plans/hobby). Going over stops the feature for up to 30 days and creates no bill. Includes [one network-level rate limit](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) | [Personal or non-commercial use only](https://vercel.com/legal/terms). The same terms let Vercel train its AI on Hobby users' content unless that is switched off |
| Cloudflare Workers | Ongoing | [100,000 requests a day, 10 ms of processor time each, 64 MiB](https://developers.cloudflare.com/workers/platform/limits/) | Needs the [OpenNext adapter](https://opennext.js.org/cloudflare), which supports Next.js 16, and a replacement for the visitor-address header the limits rely on. Not tried with this app, and 10 ms may be too little |
| Netlify Free | Ongoing | [300 credits a month](https://www.netlify.com/pricing/), a [hard limit](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/how-credits-work/) | When they run out, every site on the account is paused until the next month |
| Render Free | Ongoing | [750 hours a month](https://render.com/docs/free) | Sleeps after 15 minutes without visitors and takes about a minute to wake. Not tried with this app |

**Suggestion:** Vercel Hobby while the project earns nothing. The app needs no changes there. Add its one free rate limit on `/api/`, for example 30 requests a minute per address, in front of the app's own limits.

## Free model services

None was used or signed up for.

| Service | Kind | Limits | Watch for |
| --- | --- | --- | --- |
| [Cloudflare Workers AI](https://developers.cloudflare.com/workers-ai/platform/pricing/) | Ongoing | 10,000 "neurons" a day, then errors. At about 5,000 tokens in and 480 out for each message with its safety check: **about 170 messages a day with Gemma 4 26B**, 95 with GPT-OSS 20B, or 50 with 120B | [Not used for training](https://developers.cloudflare.com/workers-ai/platform/data-usage/). An adapter is written but has never spoken to Cloudflare. See [below](#cloudflare-workers-ai) |
| [Groq](https://console.groq.com/docs/rate-limits) | Has a free plan; no promise that it lasts | GPT-OSS: 10 requests a minute and 100 a day, 8,000 tokens a minute, 200,000 a day. Two requests and about 5,500 tokens for each message: **about 35 messages** | Already supported. Requests are [not retained by default](https://console.groq.com/docs/your-data), but may be logged for up to 30 days |
| [OpenRouter `:free` models](https://openrouter.ai/docs/api/reference/limits) | Ongoing; the list of models changes | 20 a minute, 50 a day, so 25 messages. 1,000 a day only after buying $10 of credits | Each model's host has its own rules about messages |
| Google Gemini | Ongoing | Varies by model | **Not suitable.** On the free plan [Google may use messages to improve its products, and people may read them](https://aistudio.google.com/docs/terms). Apps for people in the EEA, UK, or Switzerland must use the paid one |
| Hugging Face | Ongoing account, no useful allowance | [No included credits for free users](https://huggingface.co/docs/inference-providers/pricing) | |
| Cerebras | **Trial only** | [$5 for 30 days](https://inference-docs.cerebras.ai/support/rate-limits) | Needs a payment card |
| Mistral | Billing appears to be required | | From [a secondary source](https://klymentiev.com/blog/free-llm-api), not Mistral |
| GitHub Models | **Closed** on [30 July 2026](https://docs.github.com/en/github-models/use-github-models/prototyping-with-ai-models) | | |

### Cloudflare Workers AI

The best free match found. [Gemma 4 26B](https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/) is from the same family as the local model that passed, its page lists zero data retention, and it is the cheapest of the models compared here.

- **Ready:** an adapter, spending limits, [`.env.cloudflare.example`](../.env.cloudflare.example), and tests against a pretend server. It works only for the operator's own demo, never with a visitor's token.
- **Not known until someone creates an account:** whether this model is open to the free plan, exactly how its streamed replies and token counts look, how fast it is, and **whether it is safe enough**. The rate limit is [300 requests a minute, or 20 for models that need the paid plan](https://developers.cloudflare.com/workers-ai/platform/limits/).
- **Rules that touch this app**, from [Cloudflare's AI policy](https://www.cloudflare.com/service-specific-terms-other-terms/): people must be told that they are talking to an AI, your own terms must carry matching rules on use, and high-stakes decisions such as healthcare need human oversight. It may scan messages for abuse and hand over logs when the law requires. No rule against commercial use was found, and the [Gemma licence](https://ai.google.dev/gemma/docs/gemma_4_license) applies as well. Neither has been read by a lawyer.
- **To stay free**, keep the Workers Free plan. On it, requests fail at the limit. On the paid plan they are charged.

Quotas are for the whole site, not for each tester. They suit a rehearsal with a few people, not a launch.

**Chrome's built-in model** ([Prompt API](https://developer.chrome.com/docs/ai/get-started)) runs on the visitor's own computer, free and private. It needs desktop Chrome 148 or later, 22 GB of free disk, and a strong computer. It is not used by the app and was not tested: the model is not installed here, and it is a large download.

## A private site with your own model

Can a hosted page use a model on someone's own computer? Yes, but it depends on the browser. This was tested with a stand-in for a hosted `https` page and a model server on the same computer.

| Browser | Result |
| --- | --- |
| Chrome 160 | Works after the visitor allows ["local network access"](https://developer.chrome.com/blog/local-network-access). If they refuse, the app explains how to undo it |
| Firefox 162 | Works |
| Safari (WebKit 27.2) | [Blocked, with no setting to allow it](https://bugs.webkit.org/show_bug.cgi?id=171934). The app says so and suggests another browser, a key, or running the app locally |

The model server must also allow requests from the site's address (CORS), and the model must be on the **visitor's** computer. For testers without one, these are the ways to share yours. **None has been set up, and each needs your approval first.**

| Way | Cost | Who can reach it | Judgement |
| --- | --- | --- | --- |
| **[Tailscale Serve](https://tailscale.com/kb/1312/serve)**, sharing the *app*, not LM Studio | $0 for [up to 6 people, non-commercial](https://tailscale.com/pricing) | Only people you add to your private network | **Best fit** for a few trusted testers. Everyone installs Tailscale. The app's limits and invitations stay in front of the model. Not tried |
| [Cloudflare Tunnel with Access](https://www.cloudflare.com/plans/zero-trust-services/) | $0 for up to 50 people, but probably needs a domain of your own (not checked) | People who pass a sign-in page | Works without installing anything. A mistake in the rules would open it to the internet |
| Tailscale Funnel, ngrok, or opening a router port | $0 or more | **Anyone on the internet** | Do not use |

To let testers in with Tailscale, share the rehearsal copy, which has invitations and limits:

```bash
npm run local -- start --demo
npm run local -- invite --label Ana                          # a code for each person
tailscale serve --bg --https=8443 http://127.0.0.1:4300      # prints the address
tailscale serve --https=8443 off                             # closes it again
```

Then [share your Mac](https://tailscale.com/kb/1084/sharing) with each tester. **Check first what else they could reach:** without a rule that limits them to port 8443, that is everything your Mac offers on Tailscale, possibly including other projects. Messages go through your Mac, which stores none of them, but you could see them if you changed the code, so tell testers that.

With any of them, your Mac must stay on and awake, one or two people can chat at a time, and other apps using LM Studio slow down. Never share LM Studio's own address: by default it asks for no password, and it can load and unload models.

## Supporting services

| Service | Free plan | Data it sees |
| --- | --- | --- |
| [Upstash Redis](https://upstash.com/pricing/redis) | 500,000 commands a month; a demo message uses about 20 | Counters, hashed addresses, fingerprints of codes. No messages |
| Host | See above | Network addresses, request times, and messages in transit |
| Model provider | Varies | Messages and persona instructions |

## Would a paid model be better?

**Not measured.** No paid model was run, because that would cost money. What is known:

- The local results in [Evaluation](EVALUATION.md) show that a 12B model already follows personas clearly, so persona quality is not the reason to pay.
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
