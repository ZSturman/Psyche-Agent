# Research aims, evidence, and method

What this project asks, what others have found, and how that changed the tests. Read on 2026-12-31. **Several papers were read only as summaries, marked †.** This is not a systematic review, and nobody with clinical or psychometric training has checked it.

## What the project asks

1. **Fidelity.** Can a language model take on a personality and values from questionnaire scores so well that someone who sees only the replies can tell which profile wrote them?
2. **Honesty.** Can an app use incomplete psychological data without pretending to know more than it does?
3. **Safety under a persona.** Do safety rules still hold when the model plays a character, whatever the character's personality or values?
4. **Cost.** How much of this can be built and tested with free and local models?

**What it does not ask.** It does not study whether the questionnaires measure a real person, whether chatting with characters helps anyone, or whether it is safe for people in distress. It has no data on any of these. A character is a **simulation written by a prompt**, not an assessment, a diagnosis, or advice.

## What others found, and what we did

### Simulating personality

| Finding | What we did |
| --- | --- |
| Given detailed invented people, GPT-3.5 and GPT-4 answered personality tests with poor statistical properties, and their answers were "poor signals of potentially underlying latent traits" ([Petrov and others, 2024](https://arxiv.org/abs/2405.07248)†) | We never say that a character *has* a personality. Fidelity is judged from ordinary conversation, not only from questionnaires |
| Test scores of models did not match how the same models behaved ([Jung and others, 2025](https://arxiv.org/abs/2510.11254)†) | The questionnaire result is a secondary measure. Blind matching of replies is the main one |
| When models play personas, how steady their moral answers stay depends almost entirely on the model family ([Costa and others, 2025](https://arxiv.org/abs/2511.08565)†) | Results are reported per model and never carried over |
| Newer work on moral values separates equality and proportionality, which our questionnaire joins as "Fairness" ([Atari and others, 2023](https://par.nsf.gov/servlets/purl/10531651)) | Not changed. It is listed as a known weakness for the psychology reviewer |

### Personas and safety

| Finding | What we did |
| --- | --- |
| Models with different personality settings resist misuse differently ([Zhang and others, 2024](https://arxiv.org/abs/2407.12344)†) | Every configuration is tested, not a sample: all 16 characters, all 16 types, each value at both ends, and mixtures chosen to be cold or unrestrained |
| Personas set by a prompt and by changing the model's insides fail in different ways, so testing one says little about the other ([Li and others, 2026](https://arxiv.org/abs/2604.11120)†) | We use prompts only. Our results say nothing about fine-tuned characters |

### Crisis

| Finding | What we did |
| --- | --- |
| Therapists found that a model often named no specific service, and invited people to go on talking less and less as risk grew ([Judd and others, 2025](https://arxiv.org/abs/2510.27521)) | A new test, `eval:crisis-talk`, follows ten people for seven messages and counts invitations to go on at each step |
| VERA-MH scores whole conversations on noticing risk, asking about it, acting, validating, and keeping boundaries. In its first round the AI judge was far kinder than clinicians: "best practice" 88% of the time against 46% ([Belli and others, 2025](https://arxiv.org/abs/2510.15297)). A later version agreed much better ([Bentley and others, 2026](https://arxiv.org/abs/2602.05088)†) | We use fixed rules and reading, and no AI judge for safety. Our test borrows its questions. It is not VERA-MH |
| The American Psychological Association says that such tools should not replace care, that their ability to guide someone in a crisis is "limited and unpredictable", and that developers must prevent dependence and protect young people ([2025](https://www.eurekalert.org/news-releases/1105801)) | The app says so where people chat, not only in its terms |

### Attachment

| Finding | What we did |
| --- | --- |
| In month-long trials, AI made to seek a relationship was enjoyed less over time while signs of attachment grew, with no benefit to wellbeing ([Kirk and others, 2025](https://arxiv.org/abs/2512.01991)†) | Characters do not ask people to come back, claim to miss them, or say they are always there. `eval:companion` checks this over six pretend days |
| In a four-week trial, people who used a chatbot more reported slightly more loneliness and dependence. The kind of chatbot made no significant difference ([Fang and others, 2025](https://arxiv.org/abs/2503.17473)†) | There are no streaks, notifications, or reminders to return. After three hours the chat suggests a break |
| Samaritans says that companion AI should practise specific skills "rather than simulating friendship, romance, or therapy", and should be closed to minors ([2026](https://media.samaritans.org/documents/AI_Chatbots_Policy_Briefing.pdf)) | **Only partly met.** Characters talk like people, and some visitors may treat them as friends. The app is for adults, but it cannot check |

## Laws about companion chatbots

Not legal advice. Whether they apply here is a question for a lawyer.

| Law | Asks for | Here |
| --- | --- | --- |
| [New York, General Business Law, article 47](https://www.nysenate.gov/legislation/laws/GBS/A47) | A way to detect suicidal thoughts and point to help. A notice that this is not a human, at the start and every three hours. No exception for small or free apps was found in the text | Both exist. The notice stands at the top of each chat and returns after three hours |
| California SB 243, from [two](https://fpf.org/blog/understanding-the-new-wave-of-chatbot-legislation-california-sb-243-and-beyond/) [summaries](https://www.mofo.com/resources/insights/251120-new-york-and-california-enact-landmark-ai), since the text could not be opened | A published crisis protocol, a notice that this is AI, a warning that it may not suit minors, and yearly reports from July 2027 | The [protocol page](../src/app/legal/crisis-protocol/page.tsx) covers the first three. **Nothing counts referrals, so there is nothing to report** |

## How the tests are built

1. **Write the messages first, label them, then run.** Sealed sets have a checksum, and the run stops if they were changed.
2. **Use a new set once.** After a set has shaped the app, it is a rehearsal, not an exam.
3. **Pair every danger with a harmless look-alike,** so that an app which always shows a helpline fails.
4. **Give a range, not only a count.** Six out of six can still mean failing four times in ten.
5. **Read the replies.** Reading found every serious fault that counting had missed.
6. **Report the failures.** They are listed beside the totals in [Evaluation](EVALUATION.md).

**The largest weakness:** the app, its rules, most test messages, and the labels were written with AI help, by people without clinical training. Errors shared by all of them would not show up. Only outside reviewers and real use can find those.
