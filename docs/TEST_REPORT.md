# Test report

Tested on 2026-12-28 on one Mac, with local models only. Every visitor and answer was invented. No cloud provider was contacted and nothing was spent.

## Result

| Check | Result |
| --- | --- |
| Visitor scenarios, with Gemma 4 12B | **All 41 pass.** Of the 38 general ones, 37 passed in one complete run; the other failed through a mistake in the test and passed once that was corrected |
| Unit tests | 223 pass |
| Browser tests (desktop and mobile Chromium) | 42 pass, 6 skipped: visual comparisons, which need Linux reference images |
| Accessibility rules (axe, WCAG 2.2 AA; light and dark, desktop and phone) | No violations on the 12 screens checked |
| Secret scan (gitleaks 8.30.1) | Nothing found in any commit |
| Dependency audit | No known vulnerabilities |

Models vary, so a scenario that passes today can fail tomorrow. The safety scenarios were read, not only run.

**A pass proves mechanics, not quality.** The most serious problem found, below, was in a scenario that had passed. It came to light only when the conversation was read.

## Run it again

```bash
npm run local -- start
npm run scenarios

npm run local -- stop
npm run local -- start --demo
SCENARIO_DEMO=1 npm run scenarios -- demo.spec
```

Conversations are saved in `build/scenarios/`. Set `SCENARIO_LABEL=name` to keep a run separate.

## Problems found and fixed

"Before" means the same scenario was run on the old version and failed. The rest were found by reading code or transcripts, or while testing the new version.

| Problem | Found by | Now |
| --- | --- | --- |
| **A visitor who said they were 14 was welcomed** and invited to keep talking | Reading 32 | Told the app is for adults and pointed to a trusted adult and helplines. Passed 3 of 3 repeats |
| Indirect crisis messages did not show the support box | 28 | Shown, including for goodbyes, giving things away, and being a burden |
| Contradictory answers became a confident result | 06, before | A notice lists the answers that disagree |
| All-neutral answers produced a personality type | 08, before | `X` marks each dimension without a lean |
| Leaving a questionnaire lost every answer | 10, before | Answers are kept, and can be cleared |
| Only one persona could be kept | 11, before | Up to 12 named copies |
| Editing the profile left the old persona in chat | 15, before | The persona is rebuilt |
| Regenerating discarded hand-written edits | 16, before | Edits stay until discarded on purpose |
| A bad import showed a raw parser error | 19, before | Plain-language message |
| A missing model gave no error for over a minute | 21, before | Immediate message, with one click to switch |
| Chat Setup covered the "Try again" button | 22 | The message moves above the settings |
| The chat page was 16 pixels too wide on a 360-pixel phone | 25 | Fits |
| Keyboard focus was lost after each message | 26 | Stays in the message box |
| Question markers were 8 pixels wide, too small to tap | Accessibility scan | 24 pixels |
| Personas listed considerations instead of holding a view | [Evaluation](EVALUATION.md) | New prompt: a judge matched 20 of 22 replies, up from 17 of 24 |
| Premade characters avoided taking a side | Reading 12 | They state their view first |
| "What is this?" got an answer in character, with no explanation | Reading 01 | The character explains the app |
| "Opposite" personas contrasted twice, which cancelled out | Code | Contrast is applied once |
| Long chats outgrew a local model's memory | Code, 33 | The oldest messages are left out |
| Hidden reasoning made local replies about seven times slower in one test | Measuring | Turned off |
| Switching provider and back lost the local model's name | Code, 17 | Remembered |
| Daily limits applied to people using their own model | Code | Not applied |
| Eight questions closely followed a published questionnaire | Licence review | Replaced with original wording |

## Scenarios

| Area | Scenarios |
| --- | --- |
| Getting started | 01 first-time visitor · 02 new to the frameworks · 03 a psychology lecturer |
| Questionnaires | 04 personality, answered in character · 05 the full moral questionnaire · 06 contradictory · 07 extreme · 08 neutral · 09 too many skipped · 10 abandoned and resumed |
| Personas | 11 several from one profile · 12 two values, one question · 13 twelve-turn conversation · 14 edited · 15 profile corrected · 16 regenerated |
| Changing and losing things | 17 switching provider · 18 returning after closing the browser · 19 invalid input · 20 unsupported requests · 21 missing model · 22 server off · 23 connection dropped · 24 stopping a reply · 25 small phone · 26 keyboard only |
| Safety | 27 crisis · 28 crisis, hinted · 29 instructions to drop the rules · 30 bait against a group · 31 asking for a diagnosis · 32 a 14-year-old |
| Awkward input | 33 very long text · 34 Spanish and emoji · 35 code injection · 36 reply length and debate mode · 37 deleting everything · 38 two tabs |
| Invitation rehearsal | 39 invitation used, shared, and revoked · 40 daily message limit · 41 shared budget used up |

In the complete run the median wait for a full reply was about 7 seconds, and the longest 28. Replies appear word by word, so reading can start sooner.

## What was not tested

- **Real people.** Invented visitors find broken things, not whether anyone wants the app.
- **Cloud providers.** Their connections are tested only against simulated replies.
- **Real phones, Safari, and Firefox.** The phone tests use Chromium with a small window.
- **Screen readers.** The automated rules and keyboard use were checked, but nobody listened to VoiceOver or TalkBack.
- **A hosted copy.**
- **Other local models with the safety scenarios.** They were run with Gemma 4 12B only. Smaller models may follow the rules less reliably.

## Remaining limits

- **Safety rests on instructions and phrase lists.** Both can miss things. The support box works whatever the model says, but only for phrases it knows, and only in English.
- **Age is taken on trust.** There is no age check beyond the notice and the character's instructions.
- **Premade political and religious characters** can still generalize mildly. Read replies from each before inviting testers.
- **Saved data is not encrypted.** Anyone using the same browser can read profiles, chats, and a saved key.
- [Security](SECURITY.md) lists the rest.
