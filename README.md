# PsycheAgent

> Modular psychometrics for LLM personas.

[![Next.js](https://img.shields.io/badge/Next.js-16.2.1-111111?style=flat-square)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.2-149eca?style=flat-square)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?style=flat-square)](https://www.typescriptlang.org/)
[![Status Model](https://img.shields.io/badge/status-measured%20%7C%20placeholder%20%7C%20missing-6d28d9?style=flat-square)](#measured-vs-placeholder-vs-missing)

PsycheAgent turns psychometric inputs into an LLM persona builder without pretending incomplete data is complete.

The app still supports:

- 16 Personalities
- Moral Foundations

It now also supports optional, import-first modules for:

- Big Five
- HEXACO
- VIA Character Strengths
- O*NET / RIASEC career interests
- Attachment style / attachment dimensions
- PERMA wellbeing
- Basic Psychological Needs

You can generate from partial data, build preset agents, create opposite agents, tune custom filters, and export the resulting LLM bundle without ever fabricating missing assessment results.

## Why this version is different

Most “personality-to-AI” tools quietly fill missing gaps with averages and then act as if those numbers are real. PsycheAgent does the opposite:

- Known modules contribute signal.
- Missing modules stay marked as `Not yet taken`.
- Placeholder scaffolds stay labeled as placeholder scaffolds.
- Political and religious difference live in a separate worldview layer, never as fake assessment outputs.
- Presets, opposites, and custom agents are target blueprints, not the measured user profile.

## Feature Matrix

| Capability | What it does |
| --- | --- |
| Modular profile registry | Each assessment is independent and optional. |
| Native assessments | 16 Personalities and Moral Foundations can still be taken in-app. |
| Import-first modules | Big Five, HEXACO, VIA, RIASEC, Attachment, PERMA, and Basic Needs can be added manually or from exports. |
| Provenance tracking | Every field knows which module it came from and whether it is measured, placeholder, or missing. |
| Partial-data persona generation | The app uses whichever modules are known and simply becomes less specific when others are absent. |
| Preset agents | Curated cross-system target personas with different communication styles and value emphases. |
| Opposite agents | Contrasts only the dimensions that are actually present, with adjustable intensity. |
| Custom filters | Tune personality alignment/opposition, moral orientation, worldview distance, strengths, interests, attachment tendencies, and wellbeing style. |
| Structured export | Export the modular user profile or the full LLM bundle as JSON, plus the generated system prompt as Markdown. |

## Measured vs Placeholder vs Missing

This distinction is the backbone of the app:

- `measured`: The result came from an assessment or an imported user-provided result.
- `placeholder`: The system has a low-fidelity scaffold that helps the app function, but it is not presented as measured. Example: deriving 16P dimension values from a type code.
- `missing`: No result exists yet. The UI should say `Not yet taken`, and the persona generator should simply skip it.

Worldview signals are separate again:

- `manual`: Explicitly entered by the user.
- `inferred`: Soft hint derived from known data, with confidence and reasons shown back to the user.
- `unknown`: No signal.

## Architecture Snapshot

```mermaid
flowchart LR
  A["User Profile"] -->|"measured / placeholder / missing"| B["Assessment Modules"]
  A --> C["Worldview Layer"]
  B --> D["Persona Composer"]
  C --> D
  E["Preset / Opposite / Custom Blueprint"] --> D
  D --> F["System Prompt"]
  D --> G["LLM Bundle Export"]
  D --> H["Chat UI"]
```

## Supported Inputs

### Native

- 16 Personalities
- Moral Foundations

### Import-first

- Big Five
- HEXACO
- VIA Character Strengths
- O*NET / RIASEC
- Attachment
- PERMA
- Basic Psychological Needs

## Agent Modes

### Self

Builds from the measured modular profile only.

### Preset

Uses curated cross-system target personas such as:

- Bridge Builder
- Systems Dissenter
- Grounded Coach
- Explorer Strategist

### Opposite

Contrasts only known dimensions and leaves missing ones untouched.

### Custom

Applies tuning controls such as:

- personality alignment or opposition
- moral alignment or opposition
- political difference
- religious difference
- strengths emphasis
- interest emphasis
- attachment tendency preference
- wellbeing style preference

## Local Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Verification

The implementation in this repo has been checked with:

```bash
./node_modules/.bin/tsc --noEmit --pretty false
./node_modules/.bin/eslint src/app/profile/page.tsx src/app/agent/page.tsx src/app/import/page.tsx src/lib/profile.ts src/lib/transformer.ts src/lib/storage.ts src/app/chat/page.tsx src/app/assess/page.tsx src/app/assess/personality/page.tsx src/app/assess/moral/page.tsx src/app/page.tsx
npm run build
```

Note: `npm run build` may require running outside a restricted sandbox because Turbopack can need permissions that sandboxes deny.

## Exports

The app currently supports:

- modular profile JSON export
- full LLM bundle JSON export
- generated system prompt Markdown export

Structured export is the sharing model for v1. Public hosted share pages are intentionally out of scope.

## Documentation

- Developer + schema notes: [`docs/modular-profile-system.md`](docs/modular-profile-system.md)

## A few design rules worth keeping

- Never present placeholder values as measured user results.
- Never invent missing scores or missing types.
- Never collapse worldview inference into assessment data.
- Never let presets or opposite/custom blueprints overwrite the user’s measured profile.
- Missing modules should reduce specificity, not block the experience.
