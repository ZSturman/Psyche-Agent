# Troubleshooting

This page covers the issues most likely to come up while running PsycheAgent locally.

## Common Issues

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| `sh: next: command not found` | Dependencies are not installed. | Run `npm install`, then retry the command. |
| npm warns that Node is unsupported | npm `11.8.0` expects Node `20.17.0` or newer, while the machine may be on an older Node 20 release. | Prefer Node `20.17.0` or newer. The app may still build, but the warning is real environment noise. |
| `No provider credentials are configured` in chat | No server key is set and the current mode is not using a visitor-supplied key. | Open Chat Setup, switch to `Your key`, and enter a provider key, or set a server environment variable. |
| Provider is disabled in App key mode | The selected provider has no matching environment variable on the server. | Choose a configured provider, or switch to `Your key`. |
| `Unsupported provider requested` | The chat request uses a provider outside the supported set. | Use one of `openai`, `anthropic`, `groq`, `mistral`, or `google`. |
| `Model is required` | The chat request reached `/api/chat` without a model id. | Select a model in Chat Setup. |
| Invalid JSON import | The pasted or uploaded file is not a current PsycheAgent export or compatible legacy profile. | Export a fresh profile from the app, compare the shape, and retry with valid JSON. |
| Invalid 16P type code | The shortcut field does not match a supported type pattern. | Use a code such as `INTJ`, `ENFP-A`, or `ISTP-T`. |
| Profile or chat history disappeared | Browser site data was cleared, or a different browser/profile is being used. | Re-import a saved JSON profile if one was exported earlier. |

## Build And Start

Run:

```bash
npm run build
```

If the build passes, serve the built app with:

```bash
npm run start
```

If `npm run start` cannot bind to port `3000`, another process may already be listening there. Stop the other process or run the app on a different port in your local environment.

## Chat Setup

The app can use provider keys in two ways.

Server keys are read from environment variables:

| Provider | Environment variable |
| --- | --- |
| OpenAI | `OPENAI_API_KEY` |
| Anthropic | `ANTHROPIC_API_KEY` |
| Groq | `GROQ_API_KEY` |
| Mistral | `MISTRAL_API_KEY` |
| Google | `GOOGLE_API_KEY` |

Visitor-supplied keys are entered in Chat Setup. They are stored in browser localStorage and passed through the local `/api/chat` route to the selected provider.

If chat fails, check these details first:

1. The credential mode matches the setup you intend to use.
2. The selected provider has a key in that mode.
3. The selected model id belongs to the selected provider.
4. The provider account has access to that model.

## Local Data Reset

Because the app is local-first, most app state lives in browser localStorage. To reset the app during testing, clear site data for `localhost:3000`, then reload the app.

Before clearing site data, export any profile you want to keep from the Profile page.

## Known Development Noise

During the documentation pass, these checks were run:

```bash
npm run build
npm run lint
```

`npm run build` passed. `npm run lint` passed with two existing warnings for unused variables in `src/components/chat/ChatExperience.tsx`. The warnings do not block the documentation update.

In development mode, Next.js may show development tooling or hydration diagnostics. README screenshots were captured from the production server so those tools were not part of the images.
