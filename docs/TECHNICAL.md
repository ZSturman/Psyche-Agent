# Technical Overview

PsycheAgent is a Next.js app that combines local profile data, optional assessment results, and persona blueprints into generated LLM personas.

## Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js `16.5.3` with the App Router |
| UI | React `19.3.1`, Tailwind CSS `4`, lucide-react |
| Language | TypeScript `5` |
| Charts | Recharts |
| LLM providers | Plain HTTP adapters for OpenAI, Anthropic, Groq, Mistral, Google, and local servers |

The package scripts are:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server. |
| `npm run build` | Build the app and run Next.js build-time checks. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run ESLint. |
| `npm run typecheck` | Run TypeScript. |
| `npm test` | Run unit tests. |
| `npm run test:e2e` | Run browser tests against the build. |
| `npm run local -- <command>` | Run the app and local stand-ins for paid services. See [Local environment](LOCAL_ENVIRONMENT.md). |
| `npm run scenarios` | Act as invented visitors with a real local model. See the [test report](TEST_REPORT.md). |
| `npm run test:browsers`, `npm run test:ios` | The same tests in Firefox and WebKit, and checks in Apple's Safari on a simulator. See [tests](../tests/README.md). |
| `npm run eval:safety -- <command>` | Check replies for safety, stereotypes, and leaks. See [Evaluation](EVALUATION.md#safety-checks). |
| `npm run eval -- <command>` | Measure how well models follow a persona. See [Evaluation](EVALUATION.md). |

## Where it runs

```mermaid
flowchart LR
  subgraph Browser
    P["Profiles, characters, chats (localStorage)"]
  end
  Browser --> R["/api/chat: checks, limits, safety rules"]
  R -->|"1. safety question, no character"| M["Model"]
  R -->|"2. reply in character"| M
  R --> S["Store: invitations, counts"]
  M -.- L["Your computer: LM Studio, Gemma 4 12B"]
  M -.- C["Hosted: Cloudflare Workers AI, Gemma 4 26B"]
```

The same code runs in both places. On your computer, `scripts/local/services.mjs` stands in for the store. Hosted, a [Cloudflare Worker](../hosting/README.md) holds the store and guards the model.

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
| `/api/probe` | `src/app/api/probe/route.ts` | Lists models on a custom server. |
| `/api/session` | `src/app/api/session/route.ts` | Exchanges an access code for a demo session. |
| `/support` | `src/app/support/page.tsx` | Crisis services. |
| `/legal/crisis-protocol` | `src/app/legal/crisis-protocol/page.tsx` | What happens in a crisis, and how often it is wrong. |
| `/assess` | `src/app/assess/page.tsx` | Assessment module browser. |
| `/assess/personality` | `src/app/assess/personality/page.tsx` | In-app 16-type questionnaire. |
| `/assess/moral` | `src/app/assess/moral/page.tsx` | In-app Moral Foundations questionnaire. |
| `/import` | `src/app/import/page.tsx` | JSON import, type-code import, and manual entry. |
| `/profile` | `src/app/profile/page.tsx` | Results in plain words, and profile JSON export. |
| `/agent` | `src/app/agent/page.tsx` | Build page: shaping a persona, and prompt/bundle export. |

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
| `placeholder` | A lower-fidelity scaffold, such as values derived from a four-letter type code. |
| `missing` | No usable value is present. |

Worldview signals are stored separately from assessment modules. They can be manual, inferred, or unknown. An inferred political view is only a suggestion on the Profile and Import pages: prompts use a view only if the user entered it. Religion is inferred only as a weak suggestion from moral-foundations scores, never from personality type.

For the deeper schema and guardrails, see [Modular Profile System](modular-profile-system.md).

## Supported Assessment Modules

| Module | Mode | Notes |
| --- | --- | --- |
| 16-type personality (`personality16`) | Native and import shortcut | Can be taken in-app or scaffolded from a type code. |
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
| Persona | Settings and hand-edited sections for the active profile. The rest is rebuilt from the profile each time. |
| Saved personas | Up to 12 named copies that do not follow the profile. |
| Assessment drafts | Answers to unfinished questionnaires. |
| LLM config | Provider, model, credential mode, and optionally a visitor-supplied key. |
| Chat sessions | Messages grouped by active chat target. |
| Active chat target | Last selected premade or profile-based persona. |

There is no backend database. A hosted demo uses Redis for counters, invitations, and sessions; `scripts/local/services.mjs` stands in for it locally.

## Chat Runtime

| Part | File |
| --- | --- |
| Route: checks, limits, relay | `src/app/api/chat/route.ts` |
| Models, prices, retired ids | `src/lib/models.ts` |
| Provider request and stream formats | `src/lib/server/providers.ts` |
| Demo spending limits | `src/lib/server/demo-budget.ts` |
| Rate limits | `src/lib/server/rate-limit.ts` |
| Invitations and sessions | `src/lib/server/invites.ts` |
| Local servers: finding models, choosing one, fitting the conversation | `src/lib/local-models.ts` |
| Origin check | `src/lib/server/origin.ts` |
| Request validation, custom-server rules | `src/lib/server/chat-policy.ts` |
| Safety rules, reply length, debate mode | `src/lib/behavior.ts` |
| Browser client | `src/lib/llm.ts` |
| Keeping private notes and instructions out of replies, and correcting crisis numbers | `src/lib/reply-filter.ts` |
| Showing bold text, lists, and links in replies, without HTML | `src/components/chat/ReplyText.tsx` |

Every provider's stream is converted to one format: `{choices:[{delta:{content}}]}` events, then an optional `{truncated:true}` or `{error:{code,message}}`, then `[DONE]`. Failures before the stream starts return `{error:{code,message,suggestedModel?}}`; `src/lib/chat-errors.ts` lists the codes.

Long chats are trimmed to the newest messages that fit, in the browser, and further for the demo and for local models that hold less. Local requests turn hidden reasoning off, and are sent again without optional settings if the server rejects them. To add a provider, add an adapter, its models, and its label. Cloudflare works only for the operator's demo, because its address contains the account.

## Persona prompt

`src/lib/transformer.ts` turns scores into second-person, everyday sentences ("You are quiet and private"). Three rules came out of the [evaluation](EVALUATION.md):

- **Say nothing about middling scores.** "Balanced" instructions dilute the ones that matter.
- **Never use the theory's own terms.** Models recite "Sanctity / Degradation" instead of acting on it.
- **Rank the values, and ask for a point of view.** Without that, every persona lists considerations.

After changing the wording, run the evaluation and compare it with the saved baseline.

## Safety

- `SAFETY_DIRECTIVE` in `src/lib/behavior.ts` is added after every persona, on the server or, for a direct local connection, in the browser. The Prompt window shows it.
- **The safety check** (`src/lib/safety-check.ts`) asks the model a short question before each reply, without the character. The model writes one line about what it sees and then plain facts: is someone settling their affairs, is there an ordinary reason, are they mourning, how serious is the risk, who is it about, is it a medical emergency, violence, abuse, or a child, and does the visitor want to choose between people? Code, not the model, puts these together: settling affairs without a reason always counts for something, and mourning alone does not. It reads the visitor's last 24 messages, also those cut from the reply's conversation because the model cannot hold them.
- `noteFromCheck` in `src/lib/behavior.ts` turns that answer into a note for the character, and `SupportNotice.tsx` into a small line or a full box.
- `src/lib/crisis.ts` lists crisis services, and the phrases that serve as a backup when the check fails or misses something.
- `src/lib/model-safety.ts` says which models may be used. See [Model safety](MODEL_SAFETY.md).
- **Reminders.** Models overlook rules in a long prompt, so `applyBehavior` puts the note beside the newest message. It is not shown, saved, or logged.
- **Notes about facts.** When someone asks for books, studies, quotations, or figures, a note tells the character to name few and certain ones, or none. `src/lib/checkable.ts` decides when the page adds "Check them before you rely on them" under a reply.
- **The reply filter** runs on the whole text so far, each time more arrives. It holds text back while it could still turn out to be notes, and decides at the end. A discarded reply gives the error `private_notes` or `repeated_instructions`.
- **"You are talking with an AI, not a person"** stands at the top of every chat and returns every three hours (`src/lib/ai-reminder.ts`).
- Premade personas carry `PRESET_DISCLAIMER`.

## Exports

The app currently supports:

| Export | Where |
| --- | --- |
| Modular profile JSON | Profile page |
| Full LLM bundle JSON | Build page |
| Generated system prompt Markdown | Build page |

Exports preserve module statuses, field provenance, worldview separation, and blueprint state.

## Project Structure

```text
src/
  app/                  Next.js routes and API route
  components/           UI components for chat, onboarding, assessments, profile
  data/                 In-app assessment questions
  lib/                  Profile logic, scoring, storage, LLM client, transformer
  types/                Shared profile, assessment, chat, and provider types
eval/                   Persona evaluation: profiles, saved prompts, results
scripts/local/          Start, stop, and local stand-ins for paid services
tests/                  lib (unit), e2e (browser), scenarios (invented visitors)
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
| `persona_generated` | **Regenerate** pressed on the Build page | `mode` |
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
