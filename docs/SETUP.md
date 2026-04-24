# Setup

This guide is for running PsycheAgent locally. The short version is still:

```bash
npm install
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

## Requirements

| Tool | Notes |
| --- | --- |
| Node.js | Node `20.17.0` or newer is recommended because npm `11.8.0` warns on Node `20.11.1`. |
| npm | The repo includes `package-lock.json`, so npm is the expected package manager. |

The app has been verified to build on this machine with Node `20.11.1`, but npm prints a compatibility warning. Treat that as a reason to prefer a newer Node 20 release, not as proof that the app is broken.

## Install

```bash
npm install
```

This installs Next.js, React, TypeScript, Tailwind, the LLM client packages, Recharts, and UI dependencies.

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
| `/assess/personality` | Take the in-app 16 Personalities assessment. |
| `/assess/moral` | Take the in-app Moral Foundations assessment. |
| `/import` | Import JSON, add a 16P type code, or enter fields manually. |
| `/profile` | Review measured, placeholder, and missing profile data. |
| `/agent` | Build, tune, and export a persona. |

## Production Build

```bash
npm run build
npm run start
```

`npm run build` compiles the app and runs TypeScript checks through the Next.js build. `npm run start` serves the built app.

## Lint

```bash
npm run lint
```

At the time this documentation was updated, lint completed successfully with two warnings in `src/components/chat/ChatExperience.tsx` for unused variables. Those warnings were not changed because this pass was documentation-only.

## Provider Keys

The chat UI supports two credential modes:

| Mode | How it works |
| --- | --- |
| App key | The server reads a provider key from the environment. Visitors do not need to paste their own key. |
| Your key | A visitor enters a provider key in Chat Setup. The key is stored in browser localStorage and sent through this app's `/api/chat` route to the selected provider. |

Optional server environment variables:

| Provider | Environment variable |
| --- | --- |
| OpenAI | `OPENAI_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY` |
| Groq | `GROQ_API_KEY` |
| Mistral | `MISTRAL_API_KEY` |
| Google | `GOOGLE_API_KEY` |

Example local `.env.local`:

```bash
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
GROQ_API_KEY=gsk_...
MISTRAL_API_KEY=...
GOOGLE_API_KEY=AIza...
```

Only set the keys you intend to use.

## Local Storage

PsycheAgent is local-first in its current form. It stores these items in browser localStorage:

| Stored item | What it is used for |
| --- | --- |
| Profile | Saved assessment modules, worldview signals, metadata, and migration state. |
| Persona | The last generated workbench persona for the active profile. |
| LLM config | Provider, model, credential mode, and optionally a visitor-supplied key. |
| Chat sessions | Conversation history by chat target. |
| Active chat target | The last selected premade or saved persona. |

Clearing browser site data resets the local app state.

## Deployment Notes

No deployment configuration is present in this repository. A standard Next.js deployment target should work after the required provider keys are added to the hosting environment, but provider streaming should be tested on the chosen platform before calling it production-ready.
