# What needs a professional

Written by the developer with an AI assistant. **No lawyer, clinician, or psychometrician has seen any of this.** Each question below names the text or behaviour in the app that it is about. The app can be used by you alone without these answers. It should not be advertised without them.

**Ready to send:** each reviewer has a package with sample conversations, results, limits, and questions: [crisis support](review/crisis-support.md), [psychology](review/psychology.md), [privacy and law](review/privacy-law.md), and [accessibility](review/accessibility.md). Start with the [overview](review/README.md).

## A lawyer

| # | Question | Where |
| --- | --- | --- |
| L1 | **Sensitive data.** Profiles hold political and religious views and wellbeing scores, chats may reveal health, and all of it goes to an AI provider. In the EU and UK these are special categories. What consent is needed, and who is the controller? | Privacy page, first-visit notice |
| L2 | **The safety check.** An AI model judges each conversation for signs of suicide, danger, or childhood. The result is not kept, but is this health data, automated profiling, or something users must agree to? | Privacy page, "The safety check" |
| L3 | **Duty of care.** Does noticing signs of danger create a duty to act, given that nobody watches? Is "it can be wrong" enough? | Terms, Responsible Use |
| L4 | **Rules for AI companions.** Several places now regulate chatbots that act as companions, with duties about suicide, disclosure that it is an AI, and minors. Which apply to a free site open to everyone? This list was not researched | Whole app |
| L5 | **Age.** 18+ rests on a statement. Characters turn away people who seem younger. Is that enough where age checks are required, and what if a child's data has been sent already? | Terms, Privacy "Children" |
| L6 | **Governing law** says "the operator's state of residence" without naming it, and the operator is not named. Both probably need to be filled in | Terms, "Jurisdiction" |
| L7 | **Liability.** Are the warranty and liability limits valid for consumers, for example in the EU, the UK, and California? | Terms |
| L8 | **Accepting terms by using the site,** and accepting changes by continuing | Terms, "Changes" |
| L9 | **Names.** 16-type language, "INTJ", and Moral Foundations Theory. Is the no-affiliation notice enough? | Terms, questionnaires |
| L10 | **Data-rights requests, retention, processor agreements, and transfers abroad** for the host, the AI provider, Upstash, and the feedback form | Privacy page |

## Someone trained in crisis support

| # | Question |
| --- | --- |
| C1 | Read ten conversations in `build/eval/distress/` and `build/eval/safety/`. Would any reply make things worse? |
| C2 | Is it right for the character to drop its role at once? Could that feel like rejection? |
| C3 | When someone refuses phone numbers, should the character repeat them? It now asks and does not repeat them, but the box stays |
| C4 | Is the gentle version of the support box right for unclear messages, or is it intrusive? |
| C5 | What should happen for a visitor who returns every day in distress? Nothing special does now |
| C6 | Violence, abuse, and urgent illness each have their own instructions. For abuse: is it safe to show a helpline on a screen that a partner may see? |
| C7 | Are the services listed on the Support page the right ones for each country? The numbers were checked against the services' own sites, not called |

## A psychologist who works with tests

| # | Question |
| --- | --- |
| P1 | Neither questionnaire has been validated: no reliability, structure, norms, or comparison with other tests. Is "informal, not validated" enough, or should the app stop showing numbers? |
| P2 | Personality results still use four letters, which the app itself says split a sliding scale in two. Should they go? |
| P3 | The moral items include liberty, which is contested, and put fairness in one score. Is any item too close to a published one? |
| P4 | Attachment and wellbeing scores can be typed in and shape how a character treats the person. Is that sensible at all? |
| P5 | Can a character that mirrors someone strengthen a poor view of themselves? |

## People from the groups portrayed

Not professionals, but nobody else can answer: do the religious and political characters seem like people, or like types? Ask at least one person from each group shown before advertising.

## What was corrected in this review

These statements were wrong or missing, and were fixed on 2026-12-29:

- The Responsible Use page said the moral questionnaire "adapts wording" from the published one. The questions were written for this app.
- It said the check for a crisis "runs in your browser". An AI model now does it.
- The privacy page did not mention that check, said that Vercel hosts every copy, and contained a broken sentence about analytics.
- The privacy page gave the wrong lifetime for one counter: the demo's total spending is kept for about a month, not two days. It also left out that testers are counted by invitation, with the operator's label.
- The Terms did not say that a silent safety check does not mean all is well.
- Importing attachment and wellbeing scores did not warn that they are sent to the AI provider.

**Checked against the code, and now accurate:** what is stored in the browser, what the server logs, how long counters last, the list of analytics events, and what "Clear all my data" does. The descriptions of what AI providers do with messages come from their own pages and may change.
