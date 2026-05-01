# Technical Overview

PsycheAgent is a Next.js app that combines local profile data, optional assessment results, and persona blueprints into generated LLM personas.

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.2.1` with the App Router |
| UI | React `19.2.4`, Tailwind CSS `4`, lucide-react |
| Language | TypeScript `5` |
| Charts | Recharts |
| LLM providers | OpenAI-compatible routes, Anthropic, and Google Gemini route handling |

The package scripts are:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Build the app and run Next.js build-time checks. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run ESLint. |

## Application Flow

```mermaid
flowchart LR
  A["Chat-first entry"] --> B["Premade persona or saved profile"]
  B --> C["UserProfile"]
  C --> D["Assessment modules"]
  C --> E["Worldview layer"]
  F["AgentBlueprint"] --> G["Persona composer"]
  D --> G
  E --> G
  G --> H["System prompt"]
  G --> I["LLM bundle export"]
  G --> J["Chat experience"]
```

The important separation is between profile data and target persona behavior. A profile stores user-owned data. A blueprint describes the persona being generated from that data.

## Routes

| Route | File | Purpose |
| --- | --- | --- |
| `/` | `src/app/page.tsx` | Chat-first home experience. |
| `/chat` | `src/app/chat/page.tsx` | Legacy chat route wrapper. |
| `/api/chat` | `src/app/api/chat/route.ts` | Runtime config and streaming provider proxy. |
| `/assess` | `src/app/assess/page.tsx` | Assessment module browser. |
| `/assess/personality` | `src/app/assess/personality/page.tsx` | In-app 16 Personalities assessment. |
| `/assess/moral` | `src/app/assess/moral/page.tsx` | In-app Moral Foundations assessment. |
| `/import` | `src/app/import/page.tsx` | JSON import, 16P shortcut import, and manual entry. |
| `/profile` | `src/app/profile/page.tsx` | Profile dashboard and profile JSON export. |
| `/agent` | `src/app/agent/page.tsx` | Persona workbench and prompt/bundle export. |

## Data Model

The profile model centers on three concepts:

| Concept | Purpose |
| --- | --- |
| `UserProfile` | Versioned root object for saved profile data. |
| `AssessmentModuleRecord` | One supported assessment module, including fields, status, and provenance. |
| `AgentBlueprint` | Target persona recipe for self, preset, opposite, or custom modes. |

Assessment fields can be:

| Status | Meaning |
| --- | --- |
| `measured` | Real user-provided or in-app assessment data. |
| `placeholder` | A lower-fidelity scaffold, such as values derived from a 16P type code. |
| `missing` | No usable value is present. |

Worldview signals are stored separately from assessment modules. They can be manual, inferred, or unknown. This keeps political and religious hints from being presented as psychometric assessment results.

For the deeper schema and guardrails, see [Modular Profile System](modular-profile-system.md).

## Supported Assessment Modules

| Module | Mode | Notes |
| --- | --- | --- |
| 16 Personalities | Native and import shortcut | Can be taken in-app or scaffolded from a type code. |
| Moral Foundations | Native | Can be taken in-app. |
| Big Five | Import-first | Manual entry from outside results. |
| HEXACO | Import-first | Manual entry from outside results. |
| VIA Character Strengths | Import-first | Ranked strengths and notes. |
| O*NET / RIASEC | Import-first | Career interest dimensions and optional top code. |
| Attachment | Import-first | Style and optional anxiety/avoidance dimensions. |
| PERMA Wellbeing | Import-first | Positive emotion, engagement, relationships, meaning, and accomplishment. |
| Basic Psychological Needs | Import-first | Autonomy, competence, and relatedness. |

## Persistence

Persistence is browser-local in `src/lib/storage.ts`.

| Key type | Contents |
| --- | --- |
| Profile | Current profile plus a small history of recent profiles. |
| Persona | Last generated persona for the active profile. |
| LLM config | Provider, model, credential mode, and optionally a visitor-supplied key. |
| Chat sessions | Messages grouped by active chat target. |
| Active chat target | Last selected premade or profile-based persona. |

There is no backend database in the current project.

## Chat Runtime

`src/app/api/chat/route.ts` exposes:

| Method | Behavior |
| --- | --- |
| `GET` | Returns provider availability, default provider, default model, and credential mode. |
| `POST` | Streams chat responses from the selected provider. |

Supported providers in code:

| Provider | Route behavior |
| --- | --- |
| OpenAI | OpenAI-compatible `/chat/completions` streaming. |
| Groq | OpenAI-compatible streaming through Groq's OpenAI-compatible endpoint. |
| Mistral | OpenAI-compatible streaming through Mistral's endpoint. |
| Anthropic | Anthropic Messages API streaming. |
| Google | Gemini streaming response transformed into an OpenAI-style delta stream. |

Provider support is implemented in code, but each provider should be tested in the target environment before treating it as production-ready.

## Exports

The app currently supports:

| Export | Where |
| --- | --- |
| Modular profile JSON | Profile page |
| Full LLM bundle JSON | Agent workbench |
| Generated system prompt Markdown | Agent workbench |

Exports preserve module statuses, field provenance, worldview separation, and blueprint state.

## Project Structure

```text
src/
  app/                  Next.js routes and API route
  components/           UI components for chat, onboarding, assessments, profile
  data/                 In-app assessment questions
  lib/                  Profile logic, scoring, storage, LLM client, transformer
  types/                Shared profile, assessment, chat, and provider types
docs/
  modular-profile-system.md
  SETUP.md
  TECHNICAL.md
  TROUBLESHOOTING.md
  CONTRIBUTING.md
  assets/
public/
  Static app assets
```

## Analytics

The app emits a closed enum of custom events through Vercel Web Analytics
(`@vercel/analytics`). Properties are restricted to short identifiers, numbers,
and booleans. No free text, message content, profile data, email addresses, or
API keys are ever included. The wrapper lives in `src/lib/analytics.ts`; adding
a new event requires updating both that enum and the public privacy page in
`src/app/legal/privacy/page.tsx` in the same change.

| Event | Fires when | Properties |
| --- | --- | --- |
| `chat_started` | First user message in a session | `provider`, `credentialMode` |
| `assessment_completed` | An in-app assessment finishes | `module`, `mode` |
| `profile_exported` | Profile JSON download triggered | none |
| `persona_generated` | Agent persona regenerated | `mode` |
| `byok_configured` | User switches to their own API key | `provider` |
| `feedback_submitted` | Feedback widget POST succeeds | none |

Vercel Speed Insights is also enabled to collect anonymous Core Web Vitals
(LCP, INP, CLS). Both Analytics and Speed Insights are cookie-free.

## Implementation Guardrails

- Do not present placeholder values as measured user results.
- Do not invent missing scores or missing types.
- Do not merge worldview inference into assessment data.
- Do not let preset, opposite, or custom blueprints overwrite the saved user profile.
- Missing modules should reduce specificity, not block the experience.
