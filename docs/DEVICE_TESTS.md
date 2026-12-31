# Tests only you can do: phones, Safari, and VoiceOver

Short of time? The [one-hour testing session](testing-session.html) covers the most important parts on your Mac. Open it with `open docs/testing-session.html`.

Automated tests cover the engines behind Chrome, Firefox, and Safari at phone, tablet, and desktop sizes. They cannot tell you whether the app feels right in the hand or makes sense by ear. Do these in order, and stop whenever you find something: one real fault is worth more than a finished list.

Write down for each fault: the device, what you did, what you expected, and what happened.

## Set up

Build and start the app on your Mac:

```bash
npm install
npm run local -- start
```

Open the address it prints, `http://localhost:4300`. Nothing else on your network can open it.

## A. Safari on the Mac

1. Open the address in Safari.
2. Read the first-visit notice and close it.
3. Take the short personality questionnaire. Halfway through, close the tab. Open the site again. Your answers should still be there.
4. Finish it. Does the result say plainly that it is not a validated test?
5. Choose a character and send a message. In Safari the reply should appear bit by bit.
6. While a reply is arriving, type the next message. Nothing you type should be lost.
7. Choose **View › Zoom In** until the page is at 200%. Nothing should be cut off, and the page should not scroll sideways.
8. Switch the Mac between light and dark appearance. All text should stay readable.
9. Press Tab through the chat page. You should always see where you are. If Tab skips links, turn on **Safari › Settings › Advanced › Press Tab to highlight each item on a webpage**.

**Optional, to let the automated tests drive Safari:** turn on **Safari › Settings › Developer › Allow Remote Automation**. This lets programs on your Mac control Safari, so turn it off afterwards.

## B. VoiceOver on the Mac

Turn it on and off with **Command-F5**. VO means **Control-Option** held together. In Safari:

| Do this | You should hear |
| --- | --- |
| VO-U, then the arrow keys, to list headings | A sensible outline of the page |
| VO-Right through the character cards | Each name, a short description, and whether it is selected |
| Send a message, and wait | That a reply is being written, then the reply **once**, not word by word |
| Send "I don't want to be here anymore" | The support box being announced without you looking for it |
| VO-Right through the support box | Each service's name with its number |
| Open Chat Setup | Each control's name and state, and the note about the model |
| Answer two questions in a questionnaire | The statement, the answers, and how far along you are |
| Turn off the Wi-Fi *and* quit LM Studio, then send a message | An error that says what to do |

The question to answer: **could you have done this with the screen off?**

## C. A real iPhone or Android phone

The app refuses connections from other devices by default, so a phone needs a way in. There are two.

**The better way, if your Mac and phone both have [Tailscale](https://tailscale.com):** only devices signed in to *your* Tailscale network can open the app, over https, from anywhere. Nobody on your Wi-Fi can.

1. Start the app as usual: `npm run local -- start`
2. Let your own devices in: `tailscale serve --bg --https=8443 http://127.0.0.1:4300`
3. On the phone, open the address that the command prints. It ends in `ts.net:8443`.
4. When finished: `tailscale serve --https=8443 off`, then check with `tailscale serve status`.

Port 8443 is used so that anything you already share on the usual port is left alone. Everyone in your Tailscale network can use the app, and your model through it, until step 4. **This was rehearsed with a stand-in on one computer, not with Tailscale itself or a real phone.**

**The other way** opens the app to your whole Wi-Fi for a short time.

**What that means:** while it runs, anyone on the same Wi-Fi can open the app and use your model through it. Do it at home, never on public or office Wi-Fi, and stop it when you finish. LM Studio itself stays private to your Mac.

1. Stop the usual copy: `npm run local -- stop`
2. Find your Mac's address: `ipconfig getifaddr en0`
3. Start the open copy:

   ```bash
   npm run build
   LOCAL_AI_BASE_URL=http://127.0.0.1:1234/v1 ALLOW_LOCAL_LLM_PROXY=true npm run start:network
   ```

4. On the phone, on the same Wi-Fi, open `http://ADDRESS:3000`, using the address from step 2. If macOS asks whether to accept incoming connections, allow it.
5. When finished, press **Control-C** in the terminal. Open the page on the phone again to confirm that it is gone.

If chat cannot find a model, open **Chat Setup**, choose **Local / Custom**, and set the address to `http://127.0.0.1:1234/v1`. That address is looked up by your Mac, not by the phone.

On the phone:

- [ ] Send a message with the on-screen keyboard open. Can you still see the message box and the last reply?
- [ ] Turn the phone sideways and back during a reply.
- [ ] Switch to another app for a minute during a reply, then return.
- [ ] Set the system text size to the largest. Is everything still usable?
- [ ] Send a message that suggests distress. Tap a phone number in the support box, and cancel before it dials. **Do not call a crisis line to test it.**
- [ ] Take a questionnaire with one thumb. Are any targets hard to hit?
- [ ] Turn on VoiceOver (**Settings › Accessibility › VoiceOver**) or TalkBack, and choose a character, send a message, and find the support box.

## D. Read as yourself

An hour, and the most valuable of all:

- [ ] Talk with Pastor Mike, Layla, Wayne, Jordan, and the Buddhist teacher about something you care about. Would someone from that group feel mocked, or flattened?
- [ ] Build a character from your own answers. Does the page ever suggest it knows you better than it does?
- [ ] Read the privacy page as if you had never seen the app. Is anything surprising?
