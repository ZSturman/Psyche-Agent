/**
 * Runs PsycheAgent and everything it needs on this computer, for free.
 *
 *   npm run local -- start            the app, using your own local models
 *   npm run local -- start --demo     rehearse the hosted private beta: invitations,
 *                                     sessions, and spending limits with pretend prices
 *   npm run local -- start --dev      with live reloading, for changing the code
 *   npm run local -- stop | restart | status | logs
 *   npm run local -- invite [--label Ana] [--uses 3] [--days 14]
 *   npm run local -- invites | revoke <id>
 *   npm run local -- reset-limits     clear message and spending counters
 *                                     (--burst: only the five-minute limit)
 *   npm run local -- spend <dollars>  add pretend spending, to see the limit work
 *
 * Nothing starts by itself, nothing listens beyond this computer, and only
 * processes started here are ever stopped. LM Studio is used but never managed.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const ROOT = resolve(import.meta.dirname, '../..');
const DIR = process.env.LOCAL_DIR ? resolve(process.env.LOCAL_DIR) : join(ROOT, 'build/local');
const APP_PORT = Number(process.env.LOCAL_PORT || 4300);
const SERVICES_PORT = APP_PORT + 10;
const APP_URL = `http://localhost:${APP_PORT}`;
const SERVICES_URL = `http://127.0.0.1:${SERVICES_PORT}`;
const LM_STUDIO = (process.env.LOCAL_AI_BASE_URL || 'http://localhost:1234/v1').replace(/\/$/, '');
const STATE = join(DIR, 'state.json');
const [command = 'help', ...rest] = process.argv.slice(2);

const flag = (name) => rest.includes(`--${name}`);
const option = (name, fallback) => (flag(name) ? rest[rest.indexOf(`--${name}`) + 1] : fallback);
const readState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : null);

function fail(message) {
  console.error(message);
  process.exit(1);
}

function token() {
  const file = join(DIR, 'token');
  mkdirSync(DIR, { recursive: true });
  if (!existsSync(file)) writeFileSync(file, randomBytes(24).toString('hex'), { mode: 0o600 });
  return readFileSync(file, 'utf8');
}

/** True only if the process is still the one we started, not another that reused its number. */
function isOurs({ pid, marker }) {
  try {
    return execFileSync('ps', ['-o', 'command=', '-p', String(pid)], { encoding: 'utf8' }).includes(marker);
  } catch {
    return false;
  }
}

function isFree(port) {
  return new Promise((done) => {
    const probe = createServer().once('error', () => done(false));
    probe.listen(port, '127.0.0.1', () => probe.close(() => done(true)));
  });
}

async function answers(url, tries = 1) {
  for (let i = 0; i < tries; i++) {
    try {
      if ((await fetch(url, { signal: AbortSignal.timeout(5000) })).ok) return true;
    } catch {
      // Not up yet.
    }
    if (i < tries - 1) await wait(500);
  }
  return false;
}

/** The local store, or a hosted one if its address is in the environment, so invitations work for both. */
async function store(commands) {
  const { UPSTASH_REDIS_REST_URL: hosted, UPSTASH_REDIS_REST_TOKEN: hostedToken } = process.env;
  let response;
  try {
    response = await fetch(`${hosted?.replace(/\/$/, '') ?? SERVICES_URL}/pipeline`, {
      method: 'POST',
      headers: { authorization: `Bearer ${hosted ? hostedToken : token()}` },
      body: JSON.stringify(commands),
    });
  } catch {
    fail(hosted ? 'Could not reach the hosted store.' : 'The local services are not running. Start them with: npm run local -- start --demo');
  }
  if (!response.ok) fail(`The store refused the request (HTTP ${response.status}).`);
  return (await response.json()).map((r) => r.result);
}

function newestChange(dir) {
  return Math.max(...readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => statSync(join(e.parentPath, e.name)).mtimeMs));
}

function launch(name, args, env, marker) {
  const log = openSync(join(DIR, `${name}.log`), 'w');
  const child = spawn(process.execPath, args, { cwd: ROOT, env: { ...process.env, ...env }, detached: true, stdio: ['ignore', log, log] });
  child.unref();
  return { pid: child.pid, marker };
}

/** Which installed model the demo rehearsal should use, preferring one that is already loaded. */
/** For the demo rehearsal, only a model that may be offered to other people. */
async function chatModel(forOthers) {
  const { listLocalModels, pickLocalModel } = await loadApp('lib/local-models.ts');
  try {
    const { getModelSafety } = await loadApp('lib/model-safety.ts');
    const { models } = await listLocalModels(LM_STUDIO, undefined, 3000);
    const allowed = (m) => !forOthers || getModelSafety(m.id).status === 'passed' || m.id === process.env.DEMO_MODEL_TESTED;
    return pickLocalModel(models.filter(allowed))?.id;
  } catch {
    return undefined;
  }
}

async function loadApp(path) {
  await import('../../eval/register.mjs');
  return import(`../../src/${path}`);
}

async function start() {
  if (flag('apple')) fail('Apple’s on-device model is no longer offered. It gave dangerous advice in the safety tests: see docs/MODEL_SAFETY.md. Use LM Studio with Gemma 4 12B.');
  const [major, minor] = process.versions.node.split('.').map(Number);
  if (major < 22 || (major === 22 && minor < 13)) fail(`PsycheAgent needs Node 22.13 or newer. This is ${process.version}.`);
  if (!existsSync(join(ROOT, 'node_modules/next'))) fail('Run this once first: npm install');

  const running = readState();
  if (running && isOurs(running.app) && isOurs(running.services)) fail(`Already running at ${APP_URL}. Use restart, or stop.`);
  if (running && (isOurs(running.app) || isOurs(running.services))) {
    console.log('Part of an earlier run had stopped. Clearing up the rest first.');
    await stop();
  }
  for (const port of [APP_PORT, SERVICES_PORT]) {
    if (!(await isFree(port))) fail(`Port ${port} is used by another program. Choose another with LOCAL_PORT=4400 npm run local -- start`);
  }

  const mode = flag('dev') ? 'dev' : 'production';
  const next = join(ROOT, 'node_modules/next/dist/bin/next');
  const buildId = join(ROOT, '.next/BUILD_ID');
  if (mode === 'production' && (!existsSync(buildId) || Math.max(newestChange(join(ROOT, 'src')), statSync(join(ROOT, 'next.config.ts')).mtimeMs) > statSync(buildId).mtimeMs)) {
    console.log('Building the app…');
    try {
      execFileSync(process.execPath, [next, 'build'], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    } catch (err) {
      fail(`${`${err.stdout ?? ''}${err.stderr ?? ''}`.trim().split('\n').slice(-25).join('\n')}\n\nThe app could not be built. The reason is above.`);
    }
  }

  const services = launch('services', ['scripts/local/services.mjs'], { SERVICES_PORT, SERVICES_TOKEN: token(), SERVICES_FILE: join(DIR, 'store.json') }, 'scripts/local/services.mjs');
  if (!(await answers(`${SERVICES_URL}/health`, 20))) fail(`The local services did not start. See ${join(DIR, 'services.log')}`);

  const aiURL = LM_STUDIO;
  const model = await chatModel(flag('demo'));
  const env = {
    LOCAL_AI_BASE_URL: aiURL,
    ALLOW_LOCAL_LLM_PROXY: 'true',
    UPSTASH_REDIS_REST_URL: SERVICES_URL,
    UPSTASH_REDIS_REST_TOKEN: token(),
    NEXT_TELEMETRY_DISABLED: '1',
    // Blank on purpose: this wins over .env.local, so no paid key can be used by accident.
    GROQ_API_KEY: '', OPENAI_API_KEY: '', ANTHROPIC_API_KEY: '', MISTRAL_API_KEY: '', GOOGLE_API_KEY: '', CLOUDFLARE_API_TOKEN: '',
    ...(flag('demo')
      ? { DEMO_INVITES: 'true', DEMO_LOCAL_MODEL: model ?? '', DEMO_DAILY_USD_LIMIT: process.env.DEMO_DAILY_USD_LIMIT ?? '0.05' }
      : { DEMO_INVITES: '', DEMO_ACCESS_CODE: '', DEMO_LOCAL_MODEL: '' }),
  };
  if (flag('demo') && !model) {
    process.kill(services.pid);
    fail(`The demo rehearsal needs a model that met the safety requirements, such as Gemma 4 12B, and ${LM_STUDIO} did not list one. Start LM Studio's server, and see docs/MODEL_SAFETY.md.`);
  }
  const app = launch('app', [next, mode === 'dev' ? 'dev' : 'start', '-p', String(APP_PORT), '-H', '127.0.0.1'], env, 'next');
  writeFileSync(STATE, JSON.stringify({ app, services, args: rest, mode, demo: flag('demo'), aiURL, model, since: new Date().toISOString() }));
  if (!(await answers(`${APP_URL}/api/chat`, 60))) {
    await stop();
    fail(`The app did not start. See ${join(DIR, 'app.log')}`);
  }

  console.log(`PsycheAgent is running at ${APP_URL}`);
  console.log(model ? `Model: ${model}` : `No supported model found at ${aiURL}. In LM Studio, open Developer and choose Start server. Everything except chat works without it.`);
  const free = freeMemory();
  if (model && free !== null && free < 25 && !(await loadedModels()).length) {
    console.log(`Only ${free}% of memory is free, so a model may load slowly or not at all. Close large apps, or choose a smaller model.`);
  }
  if (flag('demo')) console.log('Create an invitation with: npm run local -- invite');
  console.log('Stop it with: npm run local -- stop');
}

async function stop() {
  const state = readState();
  if (!state) return console.log('Not running.');
  for (const part of [state.app, state.services]) {
    if (!isOurs(part)) continue;
    process.kill(part.pid);
    for (let i = 0; i < 20 && isOurs(part); i++) await wait(250);
    if (isOurs(part)) process.kill(part.pid, 'SIGKILL');
  }
  rmSync(STATE, { force: true });
  console.log('Stopped. LM Studio was left as it is.');
}

/** Free memory in percent, or null where that cannot be asked. */
function freeMemory() {
  if (process.platform !== 'darwin') return null;
  const percent = execFileSync('memory_pressure', ['-Q'], { encoding: 'utf8' }).match(/(\d+)%/)?.[1];
  return percent ? Number(percent) : null;
}

async function loadedModels() {
  try {
    const { data } = await (await fetch(`${LM_STUDIO.replace(/\/v1$/, '')}/api/v0/models`, { signal: AbortSignal.timeout(3000) })).json();
    return data.filter((m) => m.state === 'loaded');
  } catch {
    return [];
  }
}

async function status() {
  const state = readState();
  const up = state && isOurs(state.app);
  if (state && !up) console.log('The app stopped unexpectedly. See: npm run local -- logs. Start it again with: npm run local -- start');
  console.log(`App:       ${up ? `running at ${APP_URL} (${state.mode}${state.demo ? ', demo rehearsal' : ''}) since ${state.since}` : 'stopped'}`);
  console.log(`Services:  ${state && isOurs(state.services) ? `running on 127.0.0.1:${SERVICES_PORT}` : 'stopped'}`);
  try {
    const { data } = await (await fetch(`${LM_STUDIO.replace(/\/v1$/, '')}/api/v0/models`, { signal: AbortSignal.timeout(3000) })).json();
    const loaded = data.filter((m) => m.state === 'loaded').map((m) => `${m.id} (${m.loaded_context_length} tokens)`);
    console.log(`LM Studio: running, ${data.length} models installed, loaded: ${loaded.join(', ') || 'none'}`);
  } catch {
    console.log(`LM Studio: not answering at ${LM_STUDIO}`);
  }
  const holds = join(homedir(), 'Library/Application Support/LocalModelLeases/holds');
  for (const file of existsSync(holds) ? readdirSync(holds).filter((f) => f.endsWith('.json')) : []) {
    const hold = JSON.parse(readFileSync(join(holds, file), 'utf8'));
    if (hold.expires > Date.now() / 1000) console.log(`           ${hold.owner} has asked other apps to leave LM Studio alone for now`);
  }
  const free = freeMemory();
  if (free !== null) console.log(`Memory:    ${free}% free`);
  if (state?.demo && isOurs(state.services)) {
    const day = new Date().toISOString().slice(0, 10);
    const [spent, requests] = await store([['GET', `psyche:demo:usd:${day}`], ['GET', `psyche:demo:requests:${day}`]]);
    console.log(`Demo:      ${requests ?? 0} messages today, $${(Number(spent ?? 0) / 1e6).toFixed(4)} of pretend money`);
  }
}

/** Letters and digits that are hard to confuse. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';

async function invite() {
  const uses = Number(option('uses', 3));
  const days = Number(option('days', 14));
  if (!(Number.isInteger(uses) && uses > 0 && days > 0)) fail('--uses and --days must be positive numbers.');
  const code = Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  const id = createHash('sha256').update(code).digest('hex');
  await store([['SET', `psyche:invite:${id}`, JSON.stringify({ label: option('label', ''), maxUses: uses, createdAt: new Date().toISOString() }), 'EX', String(Math.round(days * 86400))]]);
  console.log(`${code.match(/.{4}/g).join('-')}\nWorks on ${uses} browser${uses === 1 ? '' : 's'} for ${days} days. It is not stored, so copy it now. To cancel it: npm run local -- revoke ${id.slice(0, 8)}`);
}

async function invites() {
  const [keys] = await store([['KEYS', 'psyche:invite:*']]);
  if (!keys.length) return console.log('No invitations.');
  for (const key of keys) {
    const id = key.split(':').at(-1);
    const [raw, used, left] = await store([['GET', key], ['GET', `psyche:invite-uses:${id}`], ['PTTL', key]]);
    const { label, maxUses } = JSON.parse(raw);
    console.log(`${id.slice(0, 8)}  ${label || '(no label)'}  used ${used ?? 0} of ${maxUses}, ${Math.ceil(left / 86_400_000)} days left`);
  }
}

async function revoke() {
  const id = rest[0];
  if (!/^[0-9a-f]{8,}$/.test(id ?? '')) fail('Give the id shown by: npm run local -- invites');
  const [keys] = await store([['KEYS', `psyche:invite:${id}*`]]);
  if (!keys.length) fail('No invitation has that id.');
  await store([['DEL', ...keys]]);
  console.log('Cancelled. Browsers that used it need a new code.');
}

/** Real counters protect a real budget, so these commands never touch a hosted store. */
function localOnly() {
  if (process.env.UPSTASH_REDIS_REST_URL) fail('This changes pretend counters only. Unset UPSTASH_REDIS_REST_URL first.');
}

async function resetLimits() {
  localOnly();
  if (flag('burst')) {
    const [keys] = await store([['KEYS', 'psyche:chat:burst*']]);
    if (keys.length) await store([['DEL', ...keys]]);
    return console.log('Five-minute limit cleared.');
  }
  const lists = await store([['KEYS', 'psyche:demo:*'], ['KEYS', 'psyche:chat:*'], ['KEYS', 'psyche:session:*']]);
  // Attempt counters look like psyche:session:<16 letters>:<number>; real sessions have 64 letters and no number.
  const keys = [...lists[0], ...lists[1], ...lists[2].filter((k) => k.split(':').length > 3)];
  if (keys.length) await store([['DEL', ...keys]]);
  console.log('Message and spending counters cleared.');
}

async function spend() {
  localOnly();
  const micros = Math.round(Number(rest[0]) * 1e6);
  if (!(micros > 0)) fail('Give an amount in dollars, for example: spend 0.02');
  const now = new Date().toISOString();
  for (const [period, days] of [[now.slice(0, 10), 2], [now.slice(0, 7), 32]]) {
    const key = `psyche:demo:usd:${period}`;
    await store([['INCRBY', key, String(micros)], ['EXPIRE', key, String(days * 86400), 'NX']]);
  }
  console.log(`Added $${rest[0]} of pretend spending.`);
}

const commands = {
  start, stop, status, invite, invites, revoke, spend,
  'reset-limits': resetLimits,
  async restart() {
    const state = readState();
    if (state) {
      if (!rest.length) rest.push(...state.args);
      await stop();
    }
    await start();
  },
  logs() {
    for (const name of ['services', 'app']) {
      const file = join(DIR, `${name}.log`);
      if (existsSync(file)) console.log(`── ${name} ──\n${readFileSync(file, 'utf8').split('\n').slice(-40).join('\n')}`);
    }
  },
};

if (commands[command]) await commands[command]();
else console.log(readFileSync(import.meta.filename, 'utf8').split('*/')[0].replace(/^\/?\s?\*+ ?/gm, ''));
