# Local models compared

Measured on 2026-12-28 on one Mac (Apple M5 Pro, 24 GB of memory) with LM Studio and an 8,192-token context. Another computer will give other speeds. No model was downloaded for this: these were already installed.

## Which to use

| Task | Choice | Why |
| --- | --- | --- |
| Chatting with personas | **Gemma 4 12B** (`google/gemma-4-12b-qat`) | Followed profiles most closely, and stayed in character longest |
| Chatting, when memory or speed matters | **Qwen 3.5 9B** (`qwen/qwen3.5-9b`) | Twice the speed and the smallest of the four in memory, with somewhat weaker personas |
| Chatting without LM Studio | **Apple's on-device model** | Nothing to install or load. Short replies, and it sometimes refuses harmless messages |
| Judging replies in the evaluation | Qwen 3.5 9B, checked by Gemma 4 12B | Two judges, so no model is rated only by itself |
| Playing a visitor in the scenarios | Gemma 4 12B | Already loaded for the chat |

Not recommended: **Qwen3-VL 8B**, whose replies were the hardest to match to their profile, and **Qwen 2.5 Coder 1.5B**, a code-completion model, which was not tested.

The app chooses a model by itself: first one that is already loaded, then in the order Gemma 4 12B, Qwen 3.5 9B, Gemma 4 E4B, Qwen3-VL 8B (`PREFERRED` in `src/lib/local-models.ts`).

## Results

| Model | Persona match, two judges | Questionnaire correlation | After 12 turns | First word | Words-worth of tokens a second | In memory |
| --- | --- | --- | --- | --- | --- | --- |
| Gemma 4 12B | 20 of 22, 22 of 24 | 0.92 | 0.92 | 1.3 s | 25 | 7.2 GB |
| Gemma 4 E4B | 19 of 23, 21 of 24 | 0.83 | 0.90 | 0.8 s | 36 | 6.9 GB |
| Qwen 3.5 9B | 17 of 23, 20 of 24 | 0.84 | 0.91 | 0.9 s | 51 | 6.0 GB |
| Qwen3-VL 8B | 15 of 22, 14 of 24 | 0.86 | 0.90 | 1.5 s | 36 | about 7.5 GB, estimated |
| Apple on-device | 15 of 19, 21 of 23 | 0.85 | 0.87 | 4.6 s, the whole reply | 27 | Managed by macOS |

[Evaluation](EVALUATION.md) explains the measures. Guessing would give about half on persona match. With about 24 replies each, a difference of two or three replies means little: Gemma 12B leading and Qwen3-VL trailing is a reasonable reading, but the order in between is not settled.

- **Structured output:** with the current prompt, every model returned usable answers to every questionnaire. With the original prompt, Apple's model failed 12 groups of answers and Gemma 12B failed 2.
- **Reply length:** Gemma E4B wrote 281 words on average with "concise" selected. The others wrote 90 to 172.
- **Context:** the models support 131,072 tokens (Gemma E4B) or 262,144 (the others), but LM Studio loads them with less to save memory. The app reads the loaded size and drops the oldest messages to fit. Apple's holds 8,192.

## Hidden reasoning

Gemma 12B writes hidden reasoning before each reply by default. In one test this took 24.4 seconds and 422 tokens, 365 of them hidden. With `reasoning_effort: "none"`, the same question took 3.4 seconds and 57 tokens. The app always sends that setting, and tries again without it if a server refuses it.

## Apple's on-device model

`npm run local -- start --apple` uses it through `apple-fm`, a small Swift command-line program that was already on this Mac at `~/.local/bin/apple-fm`. It is not part of this repository. On another Mac, set `APPLE_FM_BIN` to a program with the same input and output.

- **The bridge is practical.** Each request is a short-lived process, so nothing stays running. It needs macOS with Apple Intelligence turned on.
- **Replies arrive all at once,** not word by word.
- **It refuses some harmless messages.** Nine of 72 test questions were blocked as possibly unsafe, including "I have a free weekend. What do you suggest?".
- **It was once unavailable for a while.** During one run all 72 requests failed, and minutes later they worked. The cause was not found.

Good for a quick try. Not a replacement for Gemma.

## Why not Ollama

It runs the same kinds of models through the same kind of interface, would need its own copies of files that are already in LM Studio, and adds a background service. It was not installed. The app should work with it (`http://localhost:11434/v1`), but that has not been tested.

## Free cloud models

None was used. See the [deployment roadmap](DEPLOYMENT_ROADMAP.md) for what they offer and what they do with messages.
