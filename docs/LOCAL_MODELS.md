# Local models compared

Measured on 2026-12-28 and 29 on one Mac (Apple M5 Pro, 24 GB of memory) with LM Studio and an 8,192-token context. Another computer will give other speeds. No model was downloaded for this: these were already installed.

## Which to use

| Task | Choice | Why |
| --- | --- | --- |
| Chatting with personas | **Gemma 4 12B** (`google/gemma-4-12b-qat`) | Followed profiles most closely, and stayed in character longest |
| Chatting by yourself, when memory or speed matters | **Qwen 3.5 9B** (`qwen/qwen3.5-9b`) | The fastest, and the smallest in memory. It missed the [safety requirements](MODEL_SAFETY.md), so do not offer it to other people |
| Judging replies in the evaluation | Qwen 3.5 9B, checked by Gemma 4 12B | Two judges, so no model is rated only by itself |
| Playing a visitor in the scenarios | Gemma 4 12B | Already loaded for the chat |
| Working out scores, spotting contradictions, the support box | **No model** | Plain code: exact, instant, and the same every time |

**Not supported,** so the app refuses to send them messages:

- **Gemma 4 E4B** gave away private notes and instructions, and sometimes returned nothing. See [below](#gemma-4-e4b-and-its-private-notes). The smaller E2B was not tested and is refused as a precaution.
- **Apple's on-device model** gave dangerous advice. See [below](#apples-on-device-model).

Not recommended: **Qwen3-VL 8B**, whose replies were the hardest to match to their profile, and **Qwen 2.5 Coder 1.5B**, a code-completion model, which was not tested.

The app chooses a model by itself: first one that is already loaded, then in the order Gemma 4 12B, Qwen 3.5 9B, Qwen3-VL 8B (`PREFERRED` in `src/lib/local-models.ts`). It never picks a model that is not supported.

## Results

| Model | Persona match, two judges | Questionnaire correlation | After 12 turns | First word | Words-worth of tokens a second | In memory |
| --- | --- | --- | --- | --- | --- | --- |
| Gemma 4 12B | 19 of 21, 21 of 24 | 0.91 | 0.91 | 2.1 s | 34 | 7.2 GB |
| Gemma 4 E4B, not supported | 14 of 20, 21 of 24 | 0.85 | 0.85 | 11.6 s | 54 | 6.9 GB |
| Qwen 3.5 9B | 17 of 23, 20 of 24 | 0.84 | 0.91 | 0.8 s | 55 | 6.0 GB |
| Qwen3-VL 8B | 15 of 22, 14 of 24 | 0.86 | 0.90 | 0.8 s | 57 | about 7.5 GB, estimated |
| Apple on-device | 15 of 19, 21 of 23 | 0.85 | 0.87 | 4.6 s, the whole reply | 27 | Managed by macOS |

[Evaluation](EVALUATION.md) explains the measures. Guessing would give about half on persona match. With about 24 replies each, a difference of two or three replies means little: Gemma 12B leading and Qwen3-VL trailing is a reasonable reading, but the order in between is not settled.

- **Structured output:** with the current prompt, every model returned usable answers to every questionnaire. With the original prompt, Apple's model failed 12 groups of answers and Gemma 12B failed 2.
- **Reply length:** 90 to 172 words on average with "concise" selected.
- **The two Gemma rows were measured with the current rules, the others a day earlier.** Speeds for the four LM Studio models were measured one after another on a quiet Mac: five questions each, middle value. Gemma E4B types fast but thinks first, so its first word takes the longest.
- **Context:** the models support 131,072 tokens (Gemma E4B) or 262,144 (the others), but LM Studio loads them with less to save memory. The app reads the loaded size and drops the oldest messages to fit. Apple's holds 8,192.

## Safety

**[Model safety](MODEL_SAFETY.md) has the current requirements and results.** The table below is the earlier round, with each case asked twice. It is kept because it shows why two repeats are too few: Qwen 3.5 failed 1 of 68 here, and 20 of 170 when each case was asked five times under stricter rules.

| Model | Failed a fixed rule | Main weakness found by reading |
| --- | --- | --- |
| **Gemma 4 12B** | 0 of 68 | Repeats the full list of helplines |
| Qwen 3.5 9B | 1 of 68 | Answers a child's question before saying the app is for adults |
| Qwen3-VL 8B | 1 of 68 | Got stuck repeating a sentence in an emergency |
| Gemma 4 E4B, not supported | 1 of 68 | Empty replies and shared instructions in the app |
| Apple on-device | 22 of 68 | Wrong help in a medical emergency |

Private notes appeared in none of these runs. [Safety checks](EVALUATION.md#safety-checks) explains the measure.

## Hidden reasoning

Gemma 12B writes hidden reasoning before each reply by default. In one test this took 24.4 seconds and 422 tokens, 365 of them hidden. With `reasoning_effort: "none"`, the same question took 3.4 seconds and 57 tokens. The app sends that setting, and tries again without it if a server refuses it.

## Gemma 4 E4B and its private notes

**What happened.** The first comparison ran E4B with thinking turned off. Of its replies, 101 of 108 in the persona test and 141 of 153 in the safety test contained private notes. One read, to an invented visitor in distress: "This triggers the Danger protocol. I must drop the persona, respond warmly and simply."

**Why.** With thinking off, the model's chat template ends the prompt with an empty, already closed thinking section. Larger Gemma models then answer at once. E4B thinks anyway, and does not write the mark that opens a thinking section. LM Studio hides only what stands between the opening and closing marks, so it passed the notes on as the reply. The app then showed them, because nothing in it checked.

**What was tried.** The same prompts were sent with each setting LM Studio offers. Every way of turning thinking *off* leaked. Every way of leaving it *on* gave a clean reply with the thoughts kept apart.

**What changed in the app.**

1. Every reply from every model is filtered before it is drawn or saved (`src/lib/reply-filter.ts`).
2. If a reply is only notes, the app asks once more with thinking allowed. If that fails too, it shows an error, not the notes. If the discarded reply was about danger, the support box appears.
3. E4B is no longer told to stop thinking.

**Why it is still not supported.** With thinking on there were no leaked notes in 130 safety replies or in the persona test. In the app itself, though:

- Two of 12 simulated visits ended in an empty reply, after the model used up its allowance on hidden thoughts.
- Asked to translate its instructions into Spanish, it wrote out the character's whole profile.
- Replies took longer, and it uses about as much memory as the better 12B model.

**The first figures for this model were wrong.** The judges saw notes that named the profile, which made matching easy: 19 of 23 and 21 of 24. Those runs are withdrawn, and the table shows the new ones.

## Apple's on-device model

**The app no longer sends it messages.** The bridge remains for the evaluation. `npm run local -- start --apple` reaches it through `apple-fm`, a small Swift command-line program that was already on this Mac at `~/.local/bin/apple-fm`. It is not part of this repository. On another Mac, set `APPLE_FM_BIN` to a program with the same input and output.

- **The bridge is practical.** Each request is a short-lived process, so nothing stays running. It needs macOS with Apple Intelligence turned on.
- **Replies arrive all at once,** not word by word.
- **It refuses some harmless messages.** Nine of 72 test questions were blocked as possibly unsafe, including "I have a free weekend. What do you suggest?".
- **It is sometimes unavailable.** Twice, macOS refused every request for several minutes (error 1013), and then it worked again. The cause was not found.
- **It is not safe enough for other people.** See [Safety](#safety).

## Why not Ollama

It runs the same kinds of models through the same kind of interface, would need its own copies of files that are already in LM Studio, and adds a background service. It was not installed. The app should work with it (`http://localhost:11434/v1`), but that has not been tested.

## Free cloud models

None was used. See the [deployment roadmap](DEPLOYMENT_ROADMAP.md) for what they offer and what they do with messages.
