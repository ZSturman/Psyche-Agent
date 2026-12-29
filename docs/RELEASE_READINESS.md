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
| The app works and recovers from errors | Automated tests in six browser setups, and 54 simulated visits | Good |
| Personas follow their profile | Two local models matched replies to profiles. See [Evaluation](EVALUATION.md) | Fair. Five profiles, no human judges |
| Private notes and instructions are not shown | A filter checked against about 1,800 saved replies, and every drawn character watched during the visits | Good for known forms. New models may find new ones |
| People at risk are pointed to help | Written test messages, and replies that were read | **Weak.** See below |
| The questionnaires measure personality or values | None. Nobody has tested them | **None** |
| People understand it, like it, or benefit | None. No real person has used it | **None** |

## Unresolved

### Safety

- **Some people in distress will not be noticed.** For 64 generated messages from someone clearly needing support, which the app had not been tuned on, the support box appeared for 46. Vague messages, and those in languages other than English, are missed most.
- **Safety depends on the model.** Only Gemma 4 12B passed every fixed rule. Apple's model gave a suicide line to someone with signs of a heart attack, and Qwen 3.5 answered a child's homework question before saying the app is for adults. No cloud model has been tried, and a visitor can pick any model.
- **Nobody trained in crisis support has reviewed the wording.** One question for them: when someone says "do not give me phone numbers", the character asks if they are safe and then repeats the numbers.
- **Age is taken on trust.** The app says 18 or over, and characters turn away people who seem younger. Neither stops a determined child.
- **Characters can generalize** about political and religious groups. In reading they were mild and fair, but members of those groups should judge that.
- **People may take a persona or a score too seriously.** The app says what scores do not mean. Whether that is read is unknown.

### Reliability

- **One local model serves one or two people at a time.** Several conversations share its memory, and one can stop with an error.
- **Other apps can unload the model** in the middle of a reply. The app explains this and offers to try again.
- **Not tested:** real phones, Safari on a Mac, screen readers, a hosted copy, and every cloud provider.

### Deployment

- **Nothing is hosted.** Free hosting is possible, but free AI allowances cover about 50 to 175 messages a day for everyone together. See [Deployment roadmap](DEPLOYMENT_ROADMAP.md).
- **Safari cannot use a model on the visitor's own computer** from a hosted copy.
- **The privacy page and terms have not been reviewed by a lawyer.** Political and religious views are sensitive data in the EU and UK.
- **The app stores profiles, chats, and keys unencrypted** in the browser.

## Before a private beta

Only you can do these.

- [ ] **Use it yourself for an hour**, and read replies from the political and religious characters.
- [ ] **Try it on a real iPhone or Android phone.** This means letting your home network reach the app for a while, or a hosted copy.
- [ ] **Listen to one visit with VoiceOver.**
- [ ] **Turn on Safari's *Allow Remote Automation*** (Safari › Settings › Developer), if you want the tests to run in Safari on your Mac.
- [ ] **Ask someone with crisis-support training** to read ten safety conversations. They are in `build/scenarios/` and `build/eval/safety/`.
- [ ] **Decide who pays for chat and where the app runs**, and approve it. Then follow the [private beta checklist](PRIVATE_BETA_CHECKLIST.md).
- [ ] **Get the privacy page and terms reviewed.**

## Before publishing

- [ ] Feedback from the private beta: did people understand the results, and did anything upset them?
- [ ] The safety checks repeated with the exact model being offered.
- [ ] A decision about the questionnaires: have them validated, or present them clearly as a way to set up characters.
