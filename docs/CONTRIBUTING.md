# Contributing

Thanks for taking a look at PsycheAgent. This is a small proof-of-concept project, so the best contributions are focused, easy to review, and careful about the profile-data model.

Repository remote:

[https://github.com/ZSturman/Psyche-Agent.git](https://github.com/ZSturman/Psyche-Agent.git)

## Local Workflow

```bash
git clone https://github.com/ZSturman/Psyche-Agent.git
cd Psyche-Agent
npm install
npm run dev
```

Before opening a pull request, run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

## Branches And Pull Requests

- Use a short, descriptive branch name.
- Keep unrelated changes out of the same pull request.
- Include a brief summary of what changed and how it was checked.
- If a change affects profile data, exports, imports, or persona generation, call that out clearly.

## Project Guardrails

The central rule is that incomplete data should stay visibly incomplete.

When changing profile, import, export, or persona-generation behavior:

- Keep measured, placeholder, and missing values distinct.
- Do not convert missing data into neutral defaults.
- Do not present a type-code scaffold as directly measured dimension scores.
- Keep political and religious worldview signals separate from assessment modules.
- Treat preset, opposite, and custom personas as target blueprints, not measured user facts.
- Preserve legacy import behavior when possible.
- Never send an inferred political or religious view to a model.

When changing personas or wording:

- Run the [evaluation](EVALUATION.md) before and after a change to the persona prompt, and read some of the replies.
- Run the safety scenarios (`npm run scenarios -- -g safety`) after a change to the safety rules, and read the conversations. A pass is not enough.
- Write a premade persona as one invented person with their own reasons, not as a group's average member. Never link a personality type to politics, religion, or ability.
- Use "16-type", not another company's brand. Mention brands only to say there is no affiliation.
- Do not claim that a result is a diagnosis, validated, or a prediction.
- Keep the crisis links and safety rules in place.

## Documentation Updates

If a change affects how visitors understand or run the project, update the README or supporting docs in the same pull request.

Useful places to update:

- `README.md`, for the visitor-facing overview.
- `docs/SETUP.md`, for local setup and configuration.
- `docs/TROUBLESHOOTING.md`, for known issues and fixes.
- `docs/SECURITY.md` and the privacy page, for anything that is stored, logged, or sent.
- `docs/TECHNICAL.md`, for architecture, routes, scripts, and data flow.
- `docs/modular-profile-system.md`, for schema and provenance rules.

## Screenshots

If the UI changes in a way that affects the README, refresh the screenshots in `docs/assets/screenshots/`. See [the asset guide](assets/README.md) for the current shot list and capture notes.
