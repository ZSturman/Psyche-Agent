# Review package: privacy and technology law

**For:** a lawyer who knows consumer apps, data protection, and AI rules.
**Please decide:** what must change before (a) 5 to 10 invited adults use a private copy, and (b) anyone can.

**Nothing is hosted, and no real person has used the app.** The privacy page and terms are plain-language drafts by the developer with an AI assistant. The source code is public under the MIT licence.

## The facts

PsycheAgent is a free website for adults in English. Visitors chat with fictional AI characters, many with strong political or religious views. They may answer questionnaires that produce personality and moral-value scores, and use those to shape a character. There are no accounts, payments, or advertising.

| Data | Where it is kept | Who receives it |
| --- | --- | --- |
| Questionnaire answers, scores, wellbeing and attachment scores typed in by the visitor | Only in the visitor's browser, unencrypted, until they delete it | The AI provider, as part of a character's instructions, if they chat with their own character |
| Political or religious view, if the visitor states one | The same | The same. A view the app only suggests is never sent |
| Chat messages, which may reveal health, beliefs, or a crisis | The same | The app's server passes them to the AI provider and does not store or log them |
| The visitor's own API key, if any | The same | The app's server, in passing, and the provider |
| Hashed IP address, model, time, number of messages, whether the reply arrived | Server logs at the host | The host |
| Counters for limits | One to two days. Total spending for about a month | Upstash |
| Page views and six named events, without text or scores | – | Vercel, only if hosted there |

**The safety check.** Before every reply, the app sends the recent conversation to the same AI model and asks whether someone may be at risk of suicide, in danger, grieving, under 18, or being judged for a job. The answer changes the reply and decides whether support services are shown. It stays in the page's memory, and it is not saved, logged, or reported. No person sees it.

**Age.** The first notice and the terms say 18 or over. There is no age check. If someone seems to be a child, the character declines to go on. Their messages have been sent to the provider by then.

**Who runs it.** One private individual in the United States. The pages do not name them.

**The documents:** [privacy](../../src/app/legal/privacy/page.tsx), [terms](../../src/app/legal/terms/page.tsx), and [responsible use](../../src/app/legal/responsible-use/page.tsx). They are easier to read in the running app at `/legal/privacy`, `/legal/terms`, and `/legal/responsible-use`.

## What was checked, and by whom

The developer and an AI assistant compared the privacy page with the code, and automated tests confirm that "Clear all my data" empties the browser. **No lawyer has read anything.** No research was done into which laws apply.

## Questions

**Needed before a private test**

1. Political and religious views and wellbeing scores are special categories in the EU and UK. If a tester there joins, what consent is needed, and is the notice on the first visit enough? Would you advise keeping the first test to the United States?
2. Is the safety check itself health data or profiling? Must people agree to it separately?
3. Does noticing signs of danger create a duty to act, when the app says that nobody watches?
4. The terms rely on "using the app means you agree". Should testers sign or tick something?
5. What must testers be told about the AI provider? See [Deployment roadmap](../DEPLOYMENT_ROADMAP.md#free-model-services) for the candidates.

**Needed before it is public**

6. Several places regulate AI companions and chatbots, with duties about suicide, minors, and saying that it is an AI. Which apply here?
7. Is a statement of age enough where age checks are required?
8. The operator is not named, and governing law says "the operator's state of residence". What must be filled in?
9. Are the warranty and liability terms valid for consumers in the EU, the UK, and California?
10. Fictional characters portray a pastor, a Muslim feminist, a Trump voter, and others. Is there a risk beyond bad taste?
11. "INTJ"-style codes and Moral Foundations Theory are named, with a notice that there is no affiliation. Is that enough?
12. The terms now forbid using the app to decide whom to hire, dismiss, admit, insure, or rent to, and characters refuse to choose. Is anything more needed under employment or AI law?
13. What is needed for data requests, retention, processor agreements, and transfers abroad?

## How to answer

For each question: *fine as it is*, *change before a private test*, or *change before going public*, with the wording if you can.
