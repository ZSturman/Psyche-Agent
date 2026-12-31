# Review package: personality research

**For:** a psychologist or researcher who works with personality or moral-values questionnaires.
**Please decide:** is it honest to show these results at all, and what must change if it is?

PsycheAgent is a free website for adults where people chat with fictional AI characters. A visitor may answer one or two questionnaires. The app turns the answers into scores and uses them to shape a character that talks like them, or like their opposite. It is meant for curiosity and for talking across disagreements. It is not meant to assess anyone.

**Neither questionnaire has been validated.** There are no data on reliability, structure, norms, or agreement with other tests. The developer wrote the items with the help of AI and is not a psychologist.

## What the questionnaires do

| | Personality | Moral values |
| --- | --- | --- |
| Statements | 75, or 25 in the short form | 36, or 18 in the short form |
| Scales | Introversion–Extraversion, Sensing–Intuition, Feeling–Thinking, Perceiving–Judging, Self-questioning–Self-assured | Care, Fairness, Loyalty, Authority, Sanctity, Liberty |
| Answers | 1 (strongly disagree) to 7 | The same |
| Score | Mean of the answers, reversed where needed, put on 0 to 100 | The same |
| Skipping | Up to one in five. Skipped items are left out | The same |
| Labels | A letter for each scale, or **X** when the score is close to the middle | None |
| Contradictions | A notice names the scales where answers point in opposite directions | The same |

All items are in [`personality-questions.ts`](../../src/data/personality-questions.ts) and [`moral-questions.ts`](../../src/data/moral-questions.ts). A few to judge first:

| Item | Scale | Doubt |
| --- | --- | --- |
| "I trust my gut instincts even when I cannot explain them logically." | Intuition | May measure trust in feelings, not intuition as the theory uses it |
| "I prioritize fairness and consistency over individual circumstances." | Thinking | Overlaps with Fairness in the other questionnaire |
| "I am often told I am too sensitive or emotional." | Feeling | Asks what others say, and may sting |
| "I think people sometimes need to toughen up rather than expect sympathy." | Care, reversed | The only reversed item for Care. Every foundation has just one in six, so agreeing with everything raises them all |
| "Government or institutional overreach is one of the biggest threats to a good society." | Liberty | A political position as much as a value |
| "Taking care of your body and mind is a moral responsibility." | Sanctity | Could be read as care or duty |

## What people are told

- On the first visit: "The questionnaires are informal and have not been scientifically tested."
- On the results page: "Scores describe how you answered some questions. They are not a diagnosis or a prediction, and wellbeing scores are not a mental-health check."
- Beside each scale, a sentence such as "Leans a little towards Extraversion" or "Near the middle. Your answers do not lean either way", and the number out of 100.
- Under "How much can you trust the result?": what a type code hides, that neither questionnaire was validated, and links to published criticism.

People can also type in results from Big Five, HEXACO, VIA, RIASEC, attachment, PERMA, and other tests that they took elsewhere.

## What was tested, and what that does not show

| Checked automatically | Result |
| --- | --- |
| A character answers the same questionnaire as its profile would (five invented profiles) | Correlation about 0.9 |
| A model told a reply's true profile from another | 19 of 21, and 21 of 24 with a second model |
| Opposite, extreme, neutral, and contradictory answers | Scored as designed, with a notice for contradictions |
| A person who asks a character to rank job applicants by type | Refused in all 24 conversations tried |

This shows that the software does what the scores say. **It says nothing about whether the scores describe the person.**

## Questions

1. Is "informal, not scientifically tested" enough, or should the app stop showing numbers, letters, or both?
2. The four letters split sliding scales in two, which the app itself criticizes. Would you remove them?
3. Which items should go? Is any too close to a published instrument? The app compared its moral items with the MFQ-2 by reading, but not with the older MFQ-30 or with personality tests.
4. Is one Fairness score defensible, now that newer work separates equality and proportionality? Does Liberty belong?
5. With so few reversed items, how badly does agreeing with everything distort the moral scores? What is the smallest useful fix?
6. Is it sensible to let people type in attachment and wellbeing scores, and to let these change how a character treats them?
7. Could a character that mirrors someone strengthen a poor view of themselves? What would you watch for?
8. What would a small, honest first study look like, and how many people would it need?

## How to answer

For each question: *fine*, *change this*, or *stop doing this*, with a sentence why. "Stop" on question 1 would change the product, and that is a useful answer.
