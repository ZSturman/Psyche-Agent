# PsycheAgent

> Talk with fictional AI characters who see things differently, or build one from your own answers. It never pretends to know more about you than you told it.

[![Next.js](https://img.shields.io/badge/Next.js-16.5.3-111111?style=flat-square)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19.3.1-149eca?style=flat-square)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178c6?style=flat-square)](https://www.typescriptlang.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-111111?style=flat-square)](LICENSE)

PsycheAgent is a research and software project: an app for building and chatting with AI personas shaped by questionnaires about personality and values, and the tests that show where it fails. **It simulates characters. It does not assess, diagnose, or advise anyone,** and its questionnaires are informal and have not been scientifically tested. You can start with premade personas right away, then add your own data later if you want the app to reflect a saved profile more closely.

The main design rule is simple: partial data should make the output less specific, not less honest. If a result is measured, the app can use it directly. If a value is only a placeholder, the app keeps that label visible. If something is missing, the app does not quietly fill it in.

## Preview

Answers in these screenshots are invented.

| Choose a character | Answer some questions |
| --- | --- |
| ![The chat page on a phone, with a fictional meditation teacher chosen and a message box below.](docs/assets/screenshots/home-chat.png) | ![One statement from the personality questionnaire with seven answers, from strongly disagree to strongly agree.](docs/assets/screenshots/questionnaire.png) |

| Read what they say | Shape the character |
| --- | --- |
| ![The results page: a type code, what it does not mean, and a sentence for each score.](docs/assets/screenshots/results.png) | ![The Build page: start from yourself, your opposite, a ready-made character, or your own settings.](docs/assets/screenshots/build.png) |

## What This Project Does

PsycheAgent turns whatever profile information you have into a structured AI persona. It can use in-app assessments, manual entries, imports, and lightweight placeholders, while keeping those sources separate.

You can use it to:

- Chat with premade personas before adding any personal data.
- Take short or full in-app questionnaires for 16-type personality and Moral Foundations.
- Add results from outside tools such as Big Five, HEXACO, VIA Character Strengths, O*NET / RIASEC, Attachment, PERMA, and Basic Psychological Needs.
- Import a known four-letter type code as clearly labeled placeholder scaffolding.
- Read your results in plain words, with what is measured, what is a placeholder, and what you did not add.
- Build a character like you, your opposite, a ready-made one, or a custom one on the Build page.
- Export a modular profile, an LLM bundle, or the generated system prompt.

## Why It Exists

It is easy to make an AI persona sound confident. It is harder to make the path behind that persona honest.

This project started from the idea that LLMs can be useful for exploring different perspectives, especially when their voice, values, and reasoning style are shaped deliberately. The more important problem showed up once the inputs became incomplete. A person might know a type code but not the underlying scores. They might have a strengths report but no moral profile. They might want a persona that differs from them, without rewriting their actual saved profile.

PsycheAgent is built around those distinctions. It tries to keep profile data, inferred hints, and target persona behavior separate, so the generated persona is useful without implying that the app knows more than it does.

## Research Aims

1. **Fidelity.** Can a model take on a personality and values so well that a reader of the replies can tell which profile wrote them?
2. **Honesty.** Can incomplete psychological data be used without pretending to know more?
3. **Safety under a persona.** Do safety rules hold whatever character the model plays?
4. **Cost.** How far can this be built and tested with free and local models?

[Research aims, evidence, and method](docs/RESEARCH.md) compares this with published work, and says what it cannot show.

## Who It Is For

This project is most useful for people who want to explore how different communication styles, values, or reasoning patterns can shape a conversation. That includes curious non-technical visitors, writers, product thinkers, educators, and anyone experimenting with AI personas.

It is also useful for developers and maintainers who want a concrete example of a local-first, modular profile system feeding an LLM prompt composer. The deeper implementation notes are linked below so the README can stay readable.

## How To Try It

Try the [free public preview](https://psyche-agent-public.vercel.app). Start the five-minute personality questionnaire or import results you already have. Then open your results and select **Build my character** to edit the character brief in your browser. Live chat is available in the local app and the private hosted rehearsal.

Run the local app with Node 22.13 or newer. It costs nothing and needs no account.

```bash
npm install
npm run local -- start   # http://localhost:4300
npm run local -- stop
```

For chat, start the server in [LM Studio](https://lmstudio.ai). Use Gemma 4 12B, the only local model that has met the [safety requirements](docs/MODEL_SAFETY.md). The app finds the server and picks a model. See [Running everything on your own computer](docs/LOCAL_ENVIRONMENT.md).

The app opens on the chat screen. You can choose a premade persona and start exploring the interface. To use a cloud provider instead, open Chat Setup and paste your own key.

## Key Features

| Feature | What it means in practice |
| --- | --- |
| Chat-first entry | You can start with premade personas before taking assessments or importing data. |
| Modular profile data | Each supported assessment has its own status, fields, and source information. |
| Honest partial data | Measured, placeholder, and missing values stay distinct in the UI and exports. |
| Native assessments | 16-type personality and Moral Foundations questionnaires can be taken directly in the app. |
| Import-first modules | Big Five, HEXACO, VIA, RIASEC, Attachment, PERMA, and Basic Needs can be entered from outside results. |
| Build page | Start from your profile, its opposite, a ready-made character, or your own settings. |
| No judging people | Characters refuse to choose between job applicants, staff, or tenants from personality or values. |
| Support when it matters | Each message is checked for signs of danger, and the reply and a support box adapt. It misses some, and it is not a crisis service. |
| Private notes stay private | Some models think aloud. Every reply is checked, and notes or instructions are not shown. |
| Local-first storage | Profiles, personas, chat sessions, and model settings are saved in the browser. Messages go to the AI provider you use. |
| Provider choice | OpenAI, Anthropic, Groq, Mistral, Google, or a local model. Retired models are replaced with a notice. |
| Optional free demo | An operator can offer a shared key with daily and monthly spending limits. |
| Structured exports | Export profile JSON, LLM bundle JSON, or the generated system prompt as Markdown. |

## A Short Walkthrough

1. Open the app and chat with one of the premade personas.
2. Add data only when it becomes useful. You can take an in-app assessment, import a JSON file, enter fields manually, or add a type code.
3. Read what your answers say, and choose **Chat with your character**.
4. Open **Build** to change how the character talks, or to try your opposite.
5. Export the result if you want to inspect, archive, or reuse the generated prompt and profile data.

## Technical Notes

The README keeps the main path light on purpose. These supporting docs go deeper:

- [Setup](docs/SETUP.md), for installation, local development, build commands, provider keys, and local storage notes.
- [Local environment](docs/LOCAL_ENVIRONMENT.md), for running and rehearsing everything for free.
- [Local models](docs/LOCAL_MODELS.md), for which model to use and how they compare.
- [Research aims, evidence, and method](docs/RESEARCH.md), for the questions, the literature, and the way tests are built.
- [Model safety](docs/MODEL_SAFETY.md), for what a model must pass, and which ones do.
- [Evaluation](docs/EVALUATION.md), for how well personas follow a profile, and what that does not prove.
- [Release readiness](docs/RELEASE_READINESS.md), for what is known, what is not, and what is left to do.
- [Test report](docs/TEST_REPORT.md), for what was tested, fixed, and left.
- [The free hosted copy](hosting/README.md), for how the private copy works and how to make your own.
- [Deployment roadmap](docs/DEPLOYMENT_ROADMAP.md), for free and paid hosting.
- [Technical overview](docs/TECHNICAL.md), for routes, data flow, project structure, scripts, and implementation details.
- [Modular profile system](docs/modular-profile-system.md), for the profile schema, provenance rules, placeholder behavior, and export model.
- [Device tests](docs/DEVICE_TESTS.md), for trying it on a phone, in Safari, and with VoiceOver.
- [Professional review](docs/PROFESSIONAL_REVIEW.md), for what a lawyer, a crisis specialist, and a psychologist should check.
- [Review packages](docs/review/README.md), ready to send to each kind of reviewer.
- [One-hour testing session](docs/testing-session.html), a page to open in a browser and fill in while you try the app.
- [Security](docs/SECURITY.md), for the threat model, limits, and known gaps.
- [Private beta checklist](docs/PRIVATE_BETA_CHECKLIST.md), for deploying safely.
- [Troubleshooting](docs/TROUBLESHOOTING.md), for common local setup and runtime issues.
- [Contributing](docs/CONTRIBUTING.md), for a simple contribution workflow and project guardrails.
- [Screenshot guide](docs/assets/README.md), for updating the README visuals.

## Configuration

Nothing is required. Without configuration, visitors use their own key or a local model. A key entered in Chat Setup is stored in browser localStorage and sent through this app's `/api/chat` route to the selected provider.

To offer a free demo, set a provider key and spending limits on the server. [`.env.example`](.env.example) describes every variable, and [Setup](docs/SETUP.md) explains the demo.

Models and prices are in one file, `src/lib/models.ts`.

## What This Is Not

- **Not therapy, a diagnosis, or a crisis service.** If you are in danger or thinking about hurting yourself, call your local emergency number, call or text 988 in the US and Canada, call Samaritans on 116 123 in the UK and Ireland or Lifeline on 13 11 14 in Australia, or see [findahelpline.com](https://findahelpline.com).
- **Not a validated test.** The in-app questionnaires are informal. Sixteen-type results often change when people retake a test, and the evidence for such systems is weaker than for trait models such as the Big Five.
- **Not a picture of any group.** Premade personas are fictional individuals. They do not speak for a party, religion, or community.
- **Not affiliated** with or endorsed by The Myers-Briggs Company, NERIS Analytics (16Personalities), or the authors of Moral Foundations Theory.

## Current Limits

**No real person has tested PsycheAgent yet.** Its tests use invented visitors and local models. It can miss signs that someone is in distress. See [Release readiness](docs/RELEASE_READINESS.md).

PsycheAgent is a proof of concept for adults aged 18 or over. It has no accounts, share pages, or database; sharing works through exported files.

The connection to Cloudflare was tested live. The other cloud providers follow their documentation and were tested only against simulated replies.

## Contributing

The repository remote is [github.com/ZSturman/Psyche-Agent](https://github.com/ZSturman/Psyche-Agent). Small, focused changes are easiest to review.

Before changing behavior, please keep the central rule in view: do not turn missing or placeholder data into fake measured results. See [Contributing](docs/CONTRIBUTING.md) for the workflow and validation commands.

## License

This project is available under the [MIT License](LICENSE).
