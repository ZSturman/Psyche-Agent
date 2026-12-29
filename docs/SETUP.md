# Setup

The quickest way to use everything, with a local model and no accounts, is `npm run local -- start`: see [Running everything on your own computer](LOCAL_ENVIRONMENT.md). This page covers the details behind it, and the settings for a hosted copy.

To change the code:

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Requirements

| Tool | Notes |
| --- | --- |
| Node.js | `22.13` or newer. `.nvmrc` pins `26`, which CI and Vercel use. |
| npm | The repo includes `package-lock.json`, so use npm. |

## Install

```bash
npm install
```

This installs Next.js, React, TypeScript, Tailwind, Recharts, and UI dependencies.

## Run Locally

```bash
npm run dev
```

The development server starts at [http://localhost:3000](http://localhost:3000).

The main routes are:

| Route | Purpose |
| --- | --- |
| `/` | Chat with premade personas or a saved persona. |
| `/assess` | Browse supported assessment modules. |
| `/assess/personality` | Take the in-app 16-type personality questionnaire. |
| `/assess/moral` | Take the in-app Moral Foundations questionnaire. |
| `/import` | Import JSON, add a type code, or enter fields manually. |
| `/profile` | Review measured, placeholder, and missing profile data. |
| `/agent` | Build, tune, and export a persona. |
| `/support` | Crisis services. |

## Production Build

```bash
npm run build
npm run start
```

`npm run build` compiles the app and runs TypeScript checks through the Next.js build. `npm run start` serves the built app.

**`npm run start` can be opened by other devices on your network.** Add `-- -H localhost` to prevent that. `npm run dev` and `npm run local` are open only to your own computer.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npm run test:e2e   # needs a build, and once: npx playwright install chromium
```

## Provider Keys

| Mode | How it works |
| --- | --- |
| Your key | A visitor enters a key in Chat Setup. It is stored in browser localStorage and sent through `/api/chat` to the selected provider. |
| Free demo | The server uses its own key, within spending limits. |

## Free Demo

The demo is off until the server has a key for a provider listed in `APP_KEY_PROVIDERS` (default `groq`). In production it also needs Redis, because serverless instances do not share memory and uncounted requests would mean an unlimited bill.

```bash
GROQ_API_KEY=...
UPSTASH_REDIS_REST_URL=...
UPSTASH_REDIS_REST_TOKEN=...
DEMO_DAILY_USD_LIMIT=0.5
DEMO_MONTHLY_USD_LIMIT=5
DEMO_INVITES=true         # personal codes; or DEMO_ACCESS_CODE=... for one shared code
```

- Before each request the app reserves the most it could cost, then corrects that once the provider reports usage. Days and months follow UTC.
- At a limit, the demo closes and visitors are offered their own key instead.
- `0` closes the demo. So does a value that is not a number.
- In development, limits are counted in memory and reset when the server restarts.
- Also set a spending limit in the provider's dashboard.

[`.env.example`](../.env.example) lists every variable.

## Models

`src/lib/models.ts` is the only place that lists hosted models. For each provider, the first is the default. To retire a model, remove it and add its id to `RETIRED_MODELS` with a replacement: saved settings move over, and the visitor sees a notice. Prices drive the demo limits, so keep them current and never too low.

To add a model without changing code:

```bash
EXTRA_MODELS="openai|new-model-id|0.25|1.5"
```

If a provider rejects a model, visitors using their own key are offered another. The demo tries a cheaper model from the same provider.

## Local Models (LM Studio and other OpenAI-compatible servers)

PsycheAgent ships with a **Local / Custom** provider so you can chat against a
model running on your own machine — no third-party key required.

### LM Studio

1. Install [LM Studio](https://lmstudio.ai) and download a chat-tuned model
   that fits in your computer's memory.
2. In LM Studio, open the **Developer** tab and start the server.
   The default endpoint is `http://localhost:1234/v1`.
3. In PsycheAgent, open Chat → Setup, choose **Local / Custom** as the
   provider, paste `http://localhost:1234/v1` into the base URL field, and
   click **Test connection**. The model dropdown will autocomplete from
   `/models`.
4. The API key field is optional for LM Studio. Leave it blank or use any
   placeholder string — the local server does not authenticate by default.

### Other OpenAI-compatible servers

The same steps work for Ollama (`http://localhost:11434/v1`), vLLM, llama.cpp's server, LiteLLM, and most servers that implement the OpenAI chat completions API.

### Which machine makes the request

| How PsycheAgent runs | What contacts the model server |
| --- | --- |
| `npm run dev` | The PsycheAgent server, on your computer |
| `npm run start` | Your browser, or the server if you set `ALLOW_LOCAL_LLM_PROXY=true` |
| A hosted site | Your browser |

When the browser makes the request, the model server must allow it: turn on CORS in LM Studio, or set `OLLAMA_ORIGINS` for Ollama to the site's address. This works only for `localhost` and `127.0.0.1`. To use a server elsewhere on your network, run PsycheAgent on your own computer. For a public server, add its host to `ALLOWED_LLM_HOSTS`.

## Local Storage

PsycheAgent is local-first in its current form. It stores these items in browser localStorage:

| Stored item | What it is used for |
| --- | --- |
| Profile | Saved assessment modules, worldview signals, metadata, and migration state. |
| Persona | The last generated workbench persona for the active profile. |
| LLM config | Provider, model, credential mode, and optionally a visitor-supplied key. |
| Chat sessions | Conversation history by chat target. |
| Active chat target | The last selected premade or saved persona. |
| Saved personas | Copies made in the workbench. |
| Unfinished questionnaires | Answers so far, removed when the questionnaire is finished. |

**Clear all my data** on the Profile page removes all of it, and ends the demo session. A demo session is an HttpOnly cookie.

## Deployment

Follow the [private beta checklist](PRIVATE_BETA_CHECKLIST.md). The app is a standard Next.js project and needs no special build settings. On a host other than Vercel, make sure the proxy in front of the app sets `X-Forwarded-For` itself, since the per-visitor limits depend on it.
