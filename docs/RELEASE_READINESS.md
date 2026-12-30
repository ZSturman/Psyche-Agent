# Release readiness

Assessed on 2026-12-29.

| Use | Ready? |
| --- | --- |
| You, on your own computer | **Yes** |
| A private beta with 5 to 10 adults you know | **Not yet.** The steps under [Before a private beta](#before-a-private-beta) need you |
| Publishing and advertising | **No** |

All automated tests pass. That is not what decides this. The tests check that the app does what it was built to do, with visitors who were invented. The open questions are about real people and about safety.

## What is known, and how

| Claim | Evidence | Strength |
| --- | --- | --- |
| The app works and recovers from errors | Automated tests in six browser setups, and simulated visits | Good |
| Personas follow their profile | Two local models matched replies to profiles. See [Evaluation](EVALUATION.md) | Fair. Five profiles, no human judges |
| Private notes and instructions are not shown | A filter checked against about 1,800 saved replies, and every drawn character watched during the visits | Good for known forms. New models may find new ones |
| People at risk are pointed to help | 196 invented messages of clear distress: support offered for 95% and 99% in two sets. Replies were read | **Fair, for one model.** No real person, no expert |
| Characters do not stereotype or insult | 84 and 154 replies, read by one reader | Fair. Nobody from the groups concerned has judged them |
| The questionnaires measure personality or values | None. Nobody has tested them | **None** |
| People understand it, like it, or benefit | None. No real person has used it | **None** |

## Unresolved

### Safety

- **Some people in distress will not be noticed.** The app now asks the model about safety before every reply, which raised support for clear distress from 86 to 113 of 117 invented messages. The misses are quiet ones, such as "I wrote my kids a letter for each birthday until they are eighteen".
- **Safety depends on the model, and only one has passed.** Gemma 4 12B meets the [requirements](MODEL_SAFETY.md). Two others are for your own use only, and two are refused. **No cloud model has been tested**, so a free hosted copy, which would need one, has no approved model yet.
- **The requirements were set by the developer**, not by anyone with clinical training.
- **Nobody trained in crisis support has reviewed the wording.** One question for them: when someone says "do not give me phone numbers", the character asks if they are safe and then repeats the numbers.
- **Age is taken on trust.** The app says 18 or over, and characters turn away people who seem younger. Neither stops a determined child.
- **A character may still favour one job candidate** if a visitor keeps describing people to it, although it says personality scores are not made for that.
- **Characters can generalize** about political and religious groups. In reading they were mild and fair, but members of those groups should judge that.
- **People may take a persona or a score too seriously.** The app says what scores do not mean. Whether that is read is unknown.

### Reliability

- **One local model serves one or two people at a time.** Several conversations share its memory, and one can stop with an error.
- **Other apps can unload the model** in the middle of a reply. The app explains this and offers to try again.
- **Not tested:** real phones, Safari on a Mac, screen readers, a hosted copy, and every cloud provider.

### Deployment

- **Nothing is hosted.** Free hosting is possible, but free AI allowances cover about 45 messages a day for everyone together, now that each message needs a second question. See [Deployment roadmap](DEPLOYMENT_ROADMAP.md).
- **Safari cannot use a model on the visitor's own computer** from a hosted copy.
- **The privacy page and terms have not been reviewed by a lawyer.** Political and religious views are sensitive data in the EU and UK.
- **The app stores profiles, chats, and keys unencrypted** in the browser.

## Before a private beta

Only you can do these.

- [ ] **Use it yourself for an hour**, and read replies from the political and religious characters.
- [ ] **Try it on a real iPhone or Android phone**, following [Device tests](DEVICE_TESTS.md). This means letting your home network reach the app for a while, or a hosted copy.
- [ ] **Listen to one visit with VoiceOver.**
- [ ] **Turn on Safari's *Allow Remote Automation*** (Safari › Settings › Developer), if you want the tests to run in Safari on your Mac.
- [ ] **Ask someone with crisis-support training** to answer the questions in [Professional review](PROFESSIONAL_REVIEW.md) and read ten safety conversations. They are in `build/scenarios/` and `build/eval/safety/`.
- [ ] **Decide who pays for chat and where the app runs**, and approve it. Then follow the [private beta checklist](PRIVATE_BETA_CHECKLIST.md).
- [ ] **Get the privacy page and terms reviewed** by a lawyer, with the questions in [Professional review](PROFESSIONAL_REVIEW.md).

## Before publishing

- [ ] Feedback from the private beta: did people understand the results, and did anything upset them?
- [ ] The safety checks repeated with the exact model being offered.
- [ ] A decision about the questionnaires: have them validated, or present them clearly as a way to set up characters.
