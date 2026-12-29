/**
 * A pretend model server that streams for real and misbehaves on request, so the
 * app's recovery can be tested in every browser without a model.
 *
 * The newest user message chooses what happens: "[stall]", "[silent]", "[drop]",
 * "[garbage]", "[empty]", "[busy]", "[slow]", "[long]". A failure word followed by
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
  const { messages } = JSON.parse(body);
  const text = messages.at(-1).content;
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
  if (mode === 'stall') return void say('I was about to say');
  if (mode === 'drop') {
    say('I was about to say');
    await wait(100);
    return res.destroy();
  }
  const words = mode === 'long' ? Array.from({ length: 400 }, (_, i) => `word${i}${i % 12 ? '' : '\n\n'}`) : `Reply ${messages.filter((m) => m.role === 'user').length} from the fake model. You said: ${text.slice(0, 60)}`.split(' ');
  for (const word of words) {
    if (res.destroyed) return;
    say(`${word} `);
    await wait(mode === 'slow' ? 400 : 4);
  }
  res.end('data: [DONE]\n\n');
}).listen(Number(process.env.FAKE_MODEL_PORT || 4978), '127.0.0.1');
