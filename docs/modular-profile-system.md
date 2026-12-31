# Modular Profile System

This document explains how PsycheAgent now stores, composes, and exports psychometric data.

## Core model

The app is organized around three separate layers:

1. `UserProfile`
2. `DerivedWorldviewSignals`
3. `AgentBlueprint`

They must remain separate.

## 1. UserProfile

`UserProfile` is the versioned root object for user-owned profile data.

It contains:

- `version`
- `assessments`
- `worldview`
- `metadata`

`assessments` is a registry keyed by supported assessment ids:

- `personality16`
- `moralFoundations`
- `bigFive`
- `hexaco`
- `viaStrengths`
- `riasec`
- `attachment`
- `perma`
- `basicNeeds`

Each assessment is an `AssessmentModuleRecord`.

## 2. AssessmentModuleRecord

Every assessment module carries:

- title and description
- mode (`native` or `import`)
- status
- field records
- optional summary text

### Status meanings

- `measured`: real imported or assessed result
- `placeholder`: low-fidelity scaffold only
- `missing`: no result yet

### Important rule

Assessment status is not enough on its own. Every field also has provenance, because partial imports are allowed.

## 3. Field provenance

Every field record includes:

- `status`
- `sourceAssessment`
- `sourceMethod`
- `updatedAt`
- optional `note`

This allows the UI and prompt composer to know:

- which module the field came from
- whether it is measured or placeholder
- whether it should appear in prompt output

## Placeholder rules

Placeholder values are allowed internally only when they are explicitly marked.

Current example:

- importing a type code like `INTJ` scaffolds dimension values at `65/35`
- those values stay `placeholder`
- the UI must not imply they were directly measured

## Missing rules

If a module is absent:

- the results page should list it under **Not added**
- the composer should skip it
- exports should preserve the missing state
- the user must still be able to continue using the app

## Worldview layer

Political and religious signals are not stored as assessment module results.

They live in `DerivedWorldviewSignals` and can be:

- `manual`
- `inferred`
- `unknown`

### Why separate?

Because political and religious framing in this app may be estimated from known signals, and that estimate must never be confused with a measured assessment result. The estimates come from group-level survey patterns and are often wrong for one person, so no confidence number is given.

### What the UI must do

- show whether the signal is manual or inferred
- show the reason when inferred, and say that it is a suggestion that is not used
- allow the user to replace it with manual input
- offer links to outside assessments if the user wants better data

## AgentBlueprint

`AgentBlueprint` defines the target LLM persona mode.

Supported modes:

- `self`
- `preset`
- `opposite`
- `custom`

This object is not part of the measured user profile.

### Why separate?

Because presets and opposite/custom tuning are target personas, not user psychometric facts.

## Persona composition

The composer should:

- use only known fields
- avoid inventing missing modules
- treat placeholders as lower-confidence scaffolds
- use a worldview only when the user entered it; never send an inferred one

### Opposite mode

Opposite mode should:

- invert only present personality, moral, and interest dimensions, never attachment, wellbeing, or needs
- leave missing dimensions missing
- use the configured intensity

### Custom mode

Custom mode should:

- honor filters only when their underlying data exists
- never guess unavailable data just to satisfy a filter

## Migration behavior

Legacy exports that only contain:

- `personality`
- `moral`
- `metadata`

should still import correctly.

Migration rules:

- map legacy `personality` to `personality16`
- map legacy `moral` to `moralFoundations`
- mark new modules as `missing`
- preserve timestamps and metadata when possible

## Export behavior

Current structured export formats:

- modular profile JSON
- agent bundle JSON
- system prompt Markdown

Exports must preserve:

- module statuses
- field provenance
- worldview separation
- target blueprint state

## Implementation guardrails

- Do not merge Big Five and HEXACO into a single trait block.
- Do not convert ranked VIA strengths into fake numeric scores.
- Do not overwrite measured user data when generating presets or opposite agents.
- Do not hide missing data behind neutral defaults.
- Do not treat inferred worldview output as if it were an assessment result.
