# Running everything on your own computer

Every feature works without an account, a paid service, or an internet connection once dependencies and a model are installed.

## Start and stop

```bash
npm install                    # once
npm run local -- start         # http://localhost:4300
npm run local -- stop
```

For chat, open LM Studio, go to **Developer**, and choose **Start server**. The app finds the server and picks a model. Without it, everything except chat works.

| Command | What it does |
| --- | --- |
| `npm run local -- start` | Builds if the code changed, then starts the app and the local services |
| `npm run local -- start --demo` | Rehearses the hosted private beta: invitations, sessions, limits, pretend spending |
| `npm run local -- start --dev` | Live reloading, for changing the code |
| `npm run local -- start --apple` | Uses Apple's on-device model instead of LM Studio (see [Local models](LOCAL_MODELS.md#apples-on-device-model)) |
| `npm run local -- restart` | Stops and starts again the same way |
| `npm run local -- status` | What is running, loaded models, free memory, pretend spending |
| `npm run local -- logs` | The last lines of each log |

Use another port with `LOCAL_PORT=4400`, set for every command. The services use the port ten above it.

## What runs

| Part | Address | Notes |
| --- | --- | --- |
| The app, as a production build | `localhost:4300` | Same code and checks as a hosted copy |
| Local services (`scripts/local/services.mjs`) | `127.0.0.1:4310` | Stands in for Upstash Redis. One small Node process, no installation |
| LM Studio | `localhost:1234` | Yours. The scripts read from it and never start, stop, or configure it |

- **Nothing starts by itself**, and nothing is installed as a background service. After a restart of the computer, everything is off.
- **Both listen only on this computer.** The services also refuse any request from a web page.
- **Only processes started by the script are stopped.** It checks that a process is still the one it started.
- **Provider keys are blanked**, even if `.env.local` has some, so testing cannot spend money.
- Logs, counters, and the services' password are in `build/local/`, which Git ignores. Delete that folder to start afresh.

### Why not real Redis

The app uses nine simple Redis commands through Upstash's web protocol. Redis itself does not speak that protocol, so it would need a second program in front of it. The stand-in is one small file, and the same tests cover it and the app's Redis code. It is not suitable for hosting.

## Rehearsing the private beta

```bash
npm run local -- start --demo
npm run local -- invite --label Ana --uses 3 --days 14
```

The first command turns on the demo with your local model in place of a paid provider. The second prints a code such as `K7QD-M2XR-9FHT-W4NB`. It is shown once, because only a fingerprint of it is stored.

| Command | What it does |
| --- | --- |
| `npm run local -- invites` | Lists invitations and how often each was used |
| `npm run local -- revoke <id>` | Cancels one, which also ends its sessions |
| `npm run local -- spend 0.02` | Adds pretend spending, to watch a limit take effect |
| `npm run local -- reset-limits` | Clears message and spending counters. Add `--burst` to clear only the five-minute limit |

A code becomes a session: a cookie that lasts 14 days and that scripts in the page cannot read. Daily message limits follow the invitation, not the network address, so moving between Wi-Fi and mobile does not reset them.

Spending is counted at Groq's prices (`DEMO_LOCAL_PRICES`, input and output dollars per million tokens) against a $0.05 daily limit. Change the limit with `DEMO_DAILY_USD_LIMIT=0.01 npm run local -- start --demo`.

## Sharing the computer with other apps

- The app prefers a model that is **already loaded**, so it does not make LM Studio swap models.
- If you choose one that is not loaded, LM Studio loads it on request. By default it then unloads the previous model that was loaded on request, which another app may be using. Pick the model marked *ready* to avoid that.
- Chat replies wait in LM Studio's own queue behind other apps' requests.
- The evaluation suite loads its own copy under its own name, waits for enough free memory, respects other apps' holds in `~/Library/Application Support/LocalModelLeases`, and unloads only what it loaded.

## Tests

| Command | Needs | Takes |
| --- | --- | --- |
| `npm test` | Nothing | Seconds |
| `npm run test:e2e` | A build | A few minutes |
| `npm run test:browsers` | A build, plus Firefox and WebKit | Longer. See [tests](../tests/README.md) |
| `npm run eval:safety -- replies <model>` | LM Studio | See [Safety checks](EVALUATION.md#safety-checks) |
| `npm run scenarios` | The app running, and a local model | About 12 minutes. See the [test report](TEST_REPORT.md) |
| `npm run eval -- generate <model>` | LM Studio | 7 to 15 minutes a model. See [Evaluation](EVALUATION.md) |
