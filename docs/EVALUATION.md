# Do the personas work?

A repeatable check of whether personas differ, stay in character, and follow their profile, and what that says about the product.

## Short answer

- **Yes, personas built from different profiles really do answer differently.** With the current prompt and Gemma 4 12B, a judge who saw only the reply and two descriptions chose the right one for 20 of 22 replies. A second judge did so for 22 of 24.
- **The original prompt was much weaker:** 17 and 18 of 24. Its personas tended to list considerations in the theory's own terms, whoever they were meant to be.
- **The difference lasts.** After 12 turns of ordinary conversation, answers still matched the profile (correlation 0.92, against 0.72 before).
- **None of this shows that the questionnaires measure personality**, or that a persona resembles the person who answered. It shows only that the model does what the profile says.

## Run it

```bash
npm run eval -- generate google/gemma-4-12b-qat             # the app's current prompt
npm run eval -- generate google/gemma-4-12b-qat --prompt v1 # a saved prompt
npm run eval -- judge qwen/qwen3.5-9b                       # blind matching
npm run eval -- report                                      # writes eval/results/summary.md
npm run eval -- freeze v3                                   # saves the current prompt for later
```

A model takes roughly 7 to 15 minutes. Use a different model as the judge where you can. Raw replies go to `build/eval/`, which Git ignores; summaries are committed in `eval/results/`.

**After changing the prompt:** freeze it, run it, and compare it with `v1` and `v2` on the same model.

## What is measured

Five invented profiles, and one with no profile as a control.

| Measure | How | Good |
| --- | --- | --- |
| Persona match | Six everyday dilemmas. A judge sees a reply and two profile descriptions, and picks the author | Near 100%. Guessing gives 50% |
| Control match | The same with replies from no profile, where no answer is right | Near 50% |
| Questionnaire correlation | The persona answers the app's own questions, and its scores are compared with its profile | Near 1 |
| After 12 turns | The same, following a conversation about unrelated things | No drop |
| Repeat spread | Points of difference when the questionnaire is repeated | Near 0 |

## Prompts compared

On Gemma 4 12B:

| Prompt | Persona match | Correlation | After 12 turns | Words |
| --- | --- | --- | --- | --- |
| `v1`, the original | 17 of 24, 18 of 24 | 0.83 | 0.72 | 238 |
| `scores-only`, a list of numbers | 19 of 24, 21 of 24 | **0.96** | **0.94** | 129 |
| `v2`, plain sentences (in use) | **20 of 22, 22 of 24** | 0.92 | 0.92 | 161 |

The new prompt also helped Apple's model: correlation rose from 0.64 to 0.85.

**A bare list of scores does almost as well as the written prompt, and better on the questionnaire.** The questionnaire favours it, since both use the same scale. In conversation the written prompt was ahead by one reply with each judge, which is too few to be sure. It was kept because people can read and edit it, and it can say which values matter most.

## What the replies look like

Asked whether it is wrong to use an old family Bible as a doorstop, with the current prompt:

- **Firm organizer:** "It is a sign of a lack of respect for what matters."
- **Free skeptic:** "There's nothing wrong with it."
- **No profile:** "It depends on how you view the purpose of an object."

With the original prompt, all three began by weighing practical use against symbolic meaning.

Remaining weaknesses, from reading the replies:

- **Strong profiles can be a little stern.** A very decisive persona may lecture about a free weekend.
- **Middling profiles sound like an ordinary assistant.** That is accurate, but dull.
- **Models are fairer and quieter than asked.** Across four models, personas scored about 15 points too high on Fairness and 9 too low on Social Energy, the two largest shifts. A persona meant to care little about fairness will still sound fair.
- **Premade characters** can still generalize mildly about their own group, even while saying that not everyone is the same.

## Is it useful?

| Feature | Judgement |
| --- | --- |
| Putting one question to two contrasting characters | The strongest use. The answers differ in substance |
| Building a character from questionnaire scores | Works, and is what sets the app apart |
| "Opposite" persona | Useful, now that it no longer contradicts itself |
| Editing sections and saving copies | Useful, especially for writers |
| Premade characters | The easiest way in. They need the most care about stereotypes |
| A persona that mirrors you | Works mechanically. Whether people find it valuable is unknown |
| Big Five, HEXACO, VIA, RIASEC, Attachment, PERMA, and needs entered by hand | Little evidence of value. Not covered by this evaluation, and they ask for results most visitors lack. Candidates to hide or remove |
| The many labels for where each value came from | Honest, but more detail than most visitors need |

These are judgements from testing with invented visitors. **Only real people can show whether the app is worth their time.**

## Limits

- **Five profiles, six dilemmas, one run.** Small differences are noise.
- **The judges are small local models.** Each judged its own replies as well as the others'.
- **The safety rules gained two lines during testing.** Gemma E4B and both Qwen models ran with them; Gemma 12B and Apple's model ran just before.
- **Automatic ratings of whole conversations did not work.** `npm run eval:scenarios` asks a model to score each scenario. Its remarks were often false: it said a character had forgotten a cat's name that the reply states correctly. Use it only to pick conversations to read.
