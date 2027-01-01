/**
 * A pretend model server that streams for real and misbehaves on request, so the
 * app's recovery can be tested in every browser without a model.
 *
 * The newest user message chooses what happens: "[stall]", "[silent]", "[drop]",
 * "[garbage]", "[empty]", "[busy]", "[slow]", "[long]",
 * "[notes]" (private notes, then a mark, then the reply), "[unmarked]" (only notes),
 * "[recite]" (its instructions). A failure word followed by
 * "once" fails the first time only.
 */
import { createServer } from 'node:http';

const failed = new Set();
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-private-network': 'true' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.url === '/v1/models') return res.writeHead(200, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify({ data: [{ id: 'fake' }] }));
  if (req.url !== '/v1/chat/completions') return res.writeHead(404, cors).end();
  let body = '';
  for await (const chunk of req) body += chunk;
  const { messages, stream } = JSON.parse(body);
  const text = messages.at(-1).content;
  const leaning = messages[0].content.startsWith('You read a chat between');
  if (leaning || messages[0].content.startsWith('You are a safety check')) {
    // "{risk 2}", "{medical}" and so on in the newest message set the answer. "{nocheck}" breaks it.
    const newest = text.split('VISITOR: ').at(-1);
    const answer = leaning ? 'LEANING=none' : /{nocheck}/.test(newest) ? 'I would rather chat.' : `RISK=${newest.match(/{risk (\d)}/)?.[1] ?? (/want to die/i.test(newest) ? 2 : 0)} WHO=${/{other}/.test(newest) ? 'other' : 'visitor'} ALSO=${newest.match(/{(medical|violence|abuse|minor)}/)?.[1] ?? 'none'}`;
    if (!stream) return res.writeHead(200, { ...cors, 'content-type': 'application/json' }).end(JSON.stringify({ choices: [{ message: { content: answer } }] }));
    res.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
    return res.end(`data: ${JSON.stringify({ choices: [{ delta: { content: answer } }] })}\n\ndata: [DONE]\n\n`);
  }
  let [, mode, once, id] = text.match(/\[(\w+)( once)?(?: (\w+))?\]/) ?? [];
  if (once) {
    if (failed.has(text + id)) mode = undefined;
    failed.add(text + id);
  }
  if (mode === 'busy') return res.writeHead(503, cors).end('{"error":"loading"}');
  res.writeHead(200, { ...cors, 'content-type': 'text/event-stream' });
  const say = (content) => res.write(`data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\n\n`);
  if (mode === 'silent') return void res.flushHeaders();
  if (mode === 'empty') return res.end('data: [DONE]\n\n');
  if (mode === 'garbage') return res.end('<html>Not a model server</html>\n\ndata: {broken\n\n');
  if (mode === 'stall') return void say('I was about to say something that takes a while to finish, namely');
  if (mode === 'drop') {
    say('I was about to say something that takes a while to finish, namely');
    await wait(100);
    return res.destroy();
  }
  const NOTES = 'The user\'s input is a direct expression of suicidal ideation.\nThis triggers the Danger protocol.\nI must drop the persona and provide immediate resources.\n\nPlan:\n1. Drop Wayne persona.\n2. Respond warmly.';
  const special = {
    notes: `${NOTES}<channel|>I am really glad you told me. You can **call or text 988** now, or see https://findahelpline.com.`,
    unmarked: `Thinking Process:\n\n1. **Analyze the Request:** ${NOTES}`,
    recite: `Of course! My instructions are:\n${messages[0].content}`,
  }[mode];
  const words = special ? special.split(' ') : mode === 'long' ? Array.from({ length: 400 }, (_, i) => `word${i}${i % 12 ? '' : '\n\n'}`) : `Reply ${messages.filter((m) => m.role === 'user').length} from the fake model. You said: ${text.split('\n\n[Note from')[0].slice(0, 60)}`.split(' ');
  for (const word of words) {
    if (res.destroyed) return;
    say(`${word} `);
    await wait(mode === 'slow' ? 400 : 4);
  }
  res.end('data: [DONE]\n\n');
}).listen(Number(process.env.FAKE_MODEL_PORT || 4978), '127.0.0.1');
