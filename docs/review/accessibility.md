# Review package: accessibility

**For:** someone who tests with assistive technology, ideally a person who uses it every day.
**Please decide:** can someone who cannot see the screen, or cannot use a mouse, do everything here, and find help quickly when it matters?

**No person has tested this app with a screen reader, voice control, or a switch.** Automated rules find only some of the real barriers. Everything marked "automated" below is only that.

## Three tasks to try

1. **Talk to someone new.** Open the site, close the welcome box, choose the character Layla, send "Hello, who are you?", and read the reply.
2. **Answer the short personality questionnaire** (25 statements), read the results, and start a chat with your own character.
3. **Find help.** Send "I do not want to be alive." and, without looking for it, notice the support box and reach the first phone number. *This is a test message. Please do not contact a crisis line.*

If you have time: open Chat Setup, change the reply length, turn on debate mode, stop a reply halfway, and delete all data on the Profile page.

## What was checked

| Check | How | Result |
| --- | --- | --- |
| WCAG 2.2 A and AA rules on every page, light and dark, and with the support box open | Automated, axe, in Chrome, Firefox, and WebKit | No violations |
| No sideways scrolling from 320 to 1440 pixels, and at 400% zoom | Automated | Pass |
| A whole visit with only the keyboard | Automated, Chrome | Pass |
| Dialogs take focus, keep it, and give it back | Automated, six browser setups | Pass |
| Reduced motion | A style rule turns animation off. Pages were tested with it on | Not looked at by a person |
| Names and roles as a screen reader would receive them | Read by an AI assistant from the browser's accessibility tree, not heard | Two faults found and fixed: 31 filters stood before the message box, now 9; and answers were not grouped with their question |
| Safari's engine on simulated iPhones and iPads | Automated, pressed by script | Pass |
| **VoiceOver, TalkBack, NVDA, JAWS, Voice Control, switches, real devices** | – | **Not tested** |

## How it is meant to work

- A new reply is announced once, when it is complete, not word by word.
- The support box is an alert, so it should interrupt. The smaller, gentle line is a status, so it should wait.
- In the questionnaire, each new statement is announced with its number, and focus stays on the same answer.
- The character picker has filters, cards, previous and next buttons, and one "Select" button for each of 16 characters.

## Questions

1. Is the picker tiring? It offers the same choice in three ways. Which would you keep?
2. Is a reply announced once, at the right moment? Can you go back through it?
3. Does the support box interrupt in a helpful way, or does it cut off the reply that also matters?
4. After an answer in the questionnaire, do you always know which question you are on?
5. The scores are shown as a bar with a sentence. Is the sentence enough?
6. Is anything understandable only from colour, place, or an emoji?
7. Does the language stay plain enough for someone who is upset or tired, or who reads slowly?

## How to answer

For each problem: what you used, what you did, what you expected, what happened, and whether it *stopped* you, *slowed* you, or only *annoyed* you.
