# Tests

Four kinds of test, from fastest to slowest:

| Tier | Tool | Location | Run with |
| --- | --- | --- | --- |
| Unit + integration | [Vitest](https://vitest.dev) + Testing Library | `tests/lib/`, `tests/components/` | `npm run test` |
| End-to-end | [Playwright](https://playwright.dev) | `tests/e2e/*.spec.ts` (excluding `visual.spec.ts`) | `npm run test:e2e` |
| Visitor scenarios | Playwright, with a real local model | `tests/scenarios/` | `npm run scenarios` |
| Visual regression | Playwright `toHaveScreenshot` | `tests/e2e/visual.spec.ts` | Linux only — see below |

## Did it really pass?

```bash
npm run verify              # lint, types, unit tests, build, all browser tests
npm run verify -- last      # did the last full run pass, for exactly this commit?
npm run verify -- github    # did GitHub's checks pass, for exactly this commit?
npm run verify -- copies http://127.0.0.1:4300   # does this copy run this commit's code?
```

On 2026-12-31 a browser run was nearly reported as passed when 42 of 450 tests had run: the
browsers were missing, and a pipe hid the exit code. So now:

- The browser tests do not start if a browser is missing, the build is older than the code, or the
  server on the port runs another build.
- They fail if a test did not run, unless its reason is listed in `e2e/count-reporter.ts`.
- The outcome goes to `build/verify/`, with the commit, the build, and the counts. It says
  "unfinished" until the end, so a run that was cut off cannot look finished.
- `verify` reads each program's own exit code and never uses a pipe.
- Every page carries the commit it was built from.

## Common commands

```bash
# Vitest (unit + component tests)
npm run test            # one-shot run
npm run test:watch      # watch mode
npm run test:coverage   # with v8 coverage report (text/html/lcov)

# Playwright (end-to-end + visual)
npx playwright install chromium      # one-time browser install
npm run test:e2e                     # Chromium, desktop and phone, on port 3100
npm run test:browsers                # also Firefox, and WebKit as desktop, iPhone, and iPad
npm run test:ios -- <simulator id>   # Apple's own Safari in a simulator

# Visual regression (Linux only — see notes below)
npx playwright test tests/e2e/visual.spec.ts
npx playwright test tests/e2e/visual.spec.ts --update-snapshots
```

The Playwright config in `playwright.config.ts` boots `next start` on
`PLAYWRIGHT_PORT` (default `3100`) with `CHAT_DISABLED=0` and
`ALLOWED_ORIGINS=http://localhost:${PORT}` so the chat-policy middleware
behaves as it does in production.

No test calls a real provider. Unit tests replace `fetch`. Browser tests use
`tests/e2e/fake-model-server.mjs`, a pretend model on port 4978 that can stall, stop
halfway, vanish, or reply with private notes when a message asks for it.

`npm run test:browsers` runs six setups at once. On a busy computer that causes timeouts
that are not faults in the app, so rerun failures with
`npx playwright test --last-failed --workers=2`.

To use browsers that are already installed, set `CHROME_BIN`, `FIREFOX_BIN`, or
`WEBKIT_BIN` to the program. Playwright's WebKit is close to Safari but is not Safari.

The model evaluations (`npm run eval:…`) are separate, slow, and need a real model. See
[Evaluation](../docs/EVALUATION.md) and [Model safety](../docs/MODEL_SAFETY.md).

Scenarios need the app (`npm run local -- start`) and a model in LM Studio. They fail if
anything that looks like private notes is drawn on the page, even for a moment. Read the
saved conversations in `build/scenarios/` as well: a pass does not mean a good reply.

## Visual regression baselines

Pixel-perfect snapshots are pinned to **Linux** because text rendering
differs across operating systems. The visual specs in
`tests/e2e/visual.spec.ts` automatically `test.skip` themselves when not
running on Linux, so local macOS/Windows runs do not generate spurious
diffs.

### Generating or refreshing baselines

The standard CI workflow (`.github/workflows/ci.yml`) excludes the visual
suite via `--grep-invert "visual regression"`. To produce baselines:

1. Trigger the **Visual Regression** workflow
   (`.github/workflows/visual.yml`) from the GitHub Actions tab. Leave
   `update_snapshots` set to `true` to regenerate.
2. When the run completes, download the `visual-snapshots` artifact.
3. Replace the contents of `tests/e2e/visual.spec.ts-snapshots/` in your
   working tree with the artifact contents and commit them.

Once committed, future PRs run the visual suite locally to a Linux runner
will need to pass these baselines (visual is currently scoped to the
manual workflow only, but can be wired into the standard `e2e` job once
baselines are stable).

## CI

`.github/workflows/ci.yml` runs three jobs in parallel where possible:

- `build` — audit of runtime packages, lint, typecheck, build (uploads `.next` artifact)
- `unit` — `npm run test` (Vitest, Linux)
- `e2e` — Playwright on desktop and mobile Chromium against the built app, excluding visual
