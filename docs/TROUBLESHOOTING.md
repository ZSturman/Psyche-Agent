# Troubleshooting

This page covers the issues most likely to come up while running PsycheAgent locally.

## Common Issues

| Symptom | Likely cause | What to do |
| --- | --- | --- |
| `sh: next: command not found` | Dependencies are not installed. | Run `npm install`, then retry the command. |
| npm warns that Node is unsupported | Node is older than `22.13`. | Run `nvm use`, which reads `.nvmrc`. |
| `Add your API key in Chat Setup` | No key is set, and the demo is off. | Enter a key, or choose **Local / Custom**. |
| The free demo is not offered | No key for a provider in `APP_KEY_PROVIDERS`, or, in production, no Redis. | See [Setup](SETUP.md#free-demo). |
| The free demo has reached its limit | A spending or message limit was reached, or a limit variable is not a number. | Wait for the next UTC day or month, or change the limit. |
| `… is no longer available, so you are now using …` | A saved model was retired. | Nothing, or choose another in Chat Setup. |
| `Origin not allowed.` | The page's address is not the server's own. | Add it to `ALLOWED_ORIGINS`. |
| `Port 4300 is used by another program` | Something else is on that port. | `LOCAL_PORT=4400 npm run local -- start` |
| `That model is not installed on your model server` | It was deleted or renamed. | Use the button to switch to one that is installed. |
| A local reply takes minutes | The computer is short of memory, or the model is loading. | `npm run local -- status` shows both. Close other apps, or use a smaller model. |
| Could not reach your local server | It is not running, or does not allow requests from websites. | See [Setup](SETUP.md#which-machine-makes-the-request). |
| `Your browser is blocking this site from connecting to your own computer` | On a hosted copy, Chrome or Edge was told not to allow local network access. | Open the site settings beside the address, allow local network access, and try again. |
| `Safari does not let websites connect to your own computer` | A Safari rule that no setting changes. It affects hosted copies only. | Use Chrome, Edge, or Firefox, or run PsycheAgent on your computer. |
| `The model sent its private notes instead of a reply` | The model thinks out loud and does not mark it. The app asked twice and hid both. | Choose another model in Chat Setup. See [Local models](LOCAL_MODELS.md). |
| A model is refused as not supported | It gave dangerous advice, showed private notes, or often sent nothing in our tests. | Choose another. See [Model safety](MODEL_SAFETY.md). |
| The model picker says a model was not tested, or missed a requirement | Only Gemma 4 12B has passed so far. | You can use it yourself. Do not offer it to other people. |
| `The model stopped before finishing` | The model was unloaded, LM Studio was closed, or other conversations filled the memory they share with this one. | Choose **Try again**. If it repeats, load the model in LM Studio yourself. |
| `Unsupported provider requested` | The chat request uses a provider outside the supported set. | Use one of `openai`, `anthropic`, `groq`, `mistral`, `google`, or `customOpenAI`. |
| `Model is required` | The chat request reached `/api/chat` without a model id. | Select a model in Chat Setup. |
| Invalid JSON import | The pasted or uploaded file is not a current PsycheAgent export or compatible legacy profile. | Export a fresh profile from the app, compare the shape, and retry with valid JSON. |
| Invalid type code | The shortcut field does not match a supported type pattern. | Use a code such as `INTJ` or `ENFP`. |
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

[Setup](SETUP.md#provider-keys) explains keys and the free demo.

If chat fails, check these details first:

1. The credential mode matches the setup you intend to use.
2. The selected provider has a key in that mode.
3. The selected model id belongs to the selected provider.
4. The provider account has access to that model.

## Local Data Reset

Because the app is local-first, most app state lives in browser localStorage. To reset the app during testing, use **Clear all my data** on the Profile page, or clear site data for `localhost:3000`.

Before that, export any profile you want to keep from the Profile page.

## Known Development Noise

When the production build runs outside Vercel, the browser console shows two failed requests for `/_vercel/…/script.js`. Those analytics scripts exist only on Vercel.
