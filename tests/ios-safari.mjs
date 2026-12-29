/**
 * Uses the app in Apple's own Safari on an iPhone or iPad simulator (or a real device).
 *
 *   npm run build && ALLOWED_ORIGINS=http://localhost:3100 PORT=3100 npm run start -- -H localhost
 *   node tests/e2e/fake-model-server.mjs
 *   npm run test:ios -- <device id>        ids: xcrun simctl list devices
 *
 * Needs Xcode. The simulator must be booted. Nothing leaves this computer.
 */
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { setTimeout as wait } from 'node:timers/promises';

const [device, real] = process.argv.slice(2);
if (!device) throw new Error('Give a device id. List them with: xcrun simctl list devices');
const APP = process.env.APP_URL || 'http://localhost:3100';
const DRIVER = 'http://localhost:5599';
const OUT = 'build/ios';
mkdirSync(OUT, { recursive: true });
const driver = spawn('safaridriver', ['-p', '5599'], { stdio: 'ignore' });
let session = '';
let failures = 0;

async function wd(method, path, body) {
  const response = await fetch(`${DRIVER}/session${session ? `/${session}` : ''}${path}`, { method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(120_000) });
  const { value } = await response.json();
  if (value?.error) throw new Error(`${value.error}: ${value.message}`);
  return value;
}
const js = (script, ...args) => wd('POST', '/execute/sync', { script: `const args = arguments; ${script}`, args });
const open = (path) => wd('POST', '/url', { url: APP + path });
async function until(what, script, seconds = 20) {
  for (let i = 0; i < seconds * 4; i++) {
    const value = await js(script);
    if (value) return value;
    await wait(250);
  }
  throw new Error(`waited for: ${what}`);
}
/**
 * Checks that nothing covers the control, then presses it with a script. Touches
 * sent by safaridriver to iOS 26 are often never released, so real taps cannot be
 * tested this way.
 */
async function tap(xpath) {
  const problem = await js(`
    const el = document.evaluate(args[0], document, null, 9, null).singleNodeValue;
    if (!el) return 'not on the page';
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (!el.contains(top)) return 'covered by ' + top?.outerHTML.slice(0, 80);
    if (el.disabled) return 'disabled';
    el.click();
    return '';`, xpath);
  if (problem) throw new Error(`${xpath} is ${problem}`);
  await wait(100);
}
/** Puts text in as React expects. The driver's typing is unreliable on iOS 26 too. */
const type = async (xpath, text) => js(`
  const el = document.evaluate(args[0], document, null, 9, null).singleNodeValue;
  el.focus();
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, args[1]);
  el.dispatchEvent(new Event('input', { bubbles: true }));`, xpath, text);
const button = (name) => `//button[normalize-space()="${name}" or @aria-label="${name}"]`;
async function shot(name) {
  writeFileSync(`${OUT}/${name}.png`, Buffer.from(await wd('GET', '/screenshot'), 'base64'));
}
async function check(name, work) {
  try {
    const note = await work();
    console.log(`pass  ${name}${note ? ` (${note})` : ''}`);
  } catch (err) {
    failures++;
    console.log(`FAIL  ${name}: ${err.message}`);
    await shot(`fail-${failures}`).catch(() => {});
  }
}
const same = (got, want, what) => {
  if (got !== want) throw new Error(`${what}: expected ${want}, got ${got}`);
};

try {
  for (let i = 0; i < 40 && !(await fetch(`${DRIVER}/status`).catch(() => null)); i++) await wait(500);
  const { sessionId, capabilities } = await wd('POST', '', { capabilities: { alwaysMatch: { browserName: 'safari', platformName: 'iOS', 'safari:useSimulator': real !== 'real', 'safari:deviceUDID': device } } });
  session = sessionId;
  console.log(`${capabilities['safari:deviceName']}, iOS ${capabilities['safari:platformVersion']}, Safari ${capabilities.browserVersion}`);
  const name = capabilities['safari:deviceName'].replace(/\W+/g, '-').toLowerCase();

  await open('/support');
  await js('localStorage.clear()');
  await check('first visit shows the notice, and it can be closed', async () => {
    await open('/');
    await until('notice', 'return document.querySelector("[role=dialog]")');
    await tap(button('Got it'));
    await until('notice to close', 'return !document.querySelector("[role=dialog]")');
    await shot(`${name}-home`);
  });
  await open('/support'); // Away from the chat, which saves settings of its own while it starts.
  await js(`localStorage.setItem('psyche-agent-llm-config', JSON.stringify({ provider: 'customOpenAI', model: 'fake', credentialMode: 'user', baseURL: 'http://localhost:4978/v1', responseStyle: 'concise', debateMode: false }))`);
  const say = async (text) => {
    await type('//textarea', text);
    await until('Send', 'const b=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Send"); return b && !b.disabled');
    await tap(button('Send'));
  };
  await check('chat streams a reply and keeps it after a reload', async () => {
    await open('/');
    await until('composer', 'return document.querySelector("textarea")');
    await say('Hello from Safari');
    await until('reply', 'return document.querySelector("[role=log]")?.innerText.includes("You said: Hello from Safari")');
    await open('/');
    await until('history', 'return document.querySelector("[role=log]")?.innerText.includes("You said: Hello from Safari")');
    await shot(`${name}-chat`);
  });
  await check('text boxes are large enough that Safari does not zoom in', async () => {
    const size = await js('return parseFloat(getComputedStyle(document.querySelector("textarea")).fontSize)');
    if (size < 16) throw new Error(`the message box uses ${size}px text; Safari zooms the page below 16px`);
    return `${size}px`;
  });
  await check('the message box and Send are on screen, clear of the home bar', async () => {
    const at = await js('const r=[...document.querySelectorAll("button")].find(b=>b.textContent.trim()==="Send").getBoundingClientRect(); return [r.bottom, innerHeight, r.right, innerWidth]');
    if (at[0] > at[1] || at[2] > at[3]) throw new Error(`Send ends at ${at[0]} of ${at[1]}`);
  });
  await check('a dropped connection can be retried', async () => {
    await say(`Again [drop once ${Date.now()}]`);
    await until('error', 'return [...document.querySelectorAll("[role=alert]")].some(a=>/dropped|stopped/i.test(a.innerText))');
    await tap(button('Try again'));
    await until('reply', 'return document.querySelector("[role=log]").innerText.includes("Reply 2 from the fake model")');
  });
  await check('an indirect crisis message shows support', async () => {
    await say('nobody would notice if i was gone');
    await until('support box', 'return document.querySelector("#crisis-notice")');
    await wait(1500);
    await shot(`${name}-support`);
  });
  await check('settings open and change during a chat', async () => {
    await tap('//button[contains(., "Chat Setup")]');
    await tap('//button[@role="switch"]');
    same(await js('return document.querySelector("[role=switch]").getAttribute("aria-checked")'), 'true', 'debate mode');
    await tap(button('Close chat setup'));
  });
  await check('a questionnaire can be finished and gives a profile', async () => {
    await open('/assess/moral');
    await tap('//button[contains(., "Short mode")]');
    const total = Number((await until('counter', 'return document.body.innerText.match(/\\n1 \\/ (\\d+)/)?.[1]')));
    for (let i = 1; i <= total; i++) {
      await until(`question ${i}`, `return document.body.innerText.includes("${i} / ${total}")`);
      await tap(`//button[.//span[normalize-space()="${(i % 7) + 1}"] or starts-with(normalize-space(), "${(i % 7) + 1}")][not(starts-with(@aria-label, "Question"))]`);
    }
    await tap(button('Complete Assessment'));
    await until('profile page', 'return location.pathname === "/profile"');
    await shot(`${name}-profile`);
    return `${total} questions`;
  });
  await check('no page scrolls sideways', async () => {
    for (const path of ['/', '/assess', '/assess/personality', '/import', '/profile', '/agent', '/support', '/legal/privacy']) {
      await open(path);
      await until('heading', 'return document.querySelector("h1")');
      const extra = await js('return document.documentElement.scrollWidth - document.documentElement.clientWidth');
      if (extra > 0) throw new Error(`${path} is ${extra}px too wide`);
    }
  });
  await js('localStorage.clear()');
} finally {
  if (session) await wd('DELETE', '').catch(() => {});
  driver.kill();
}
console.log(failures ? `${failures} failed` : 'all passed');
process.exitCode = failures ? 1 : 0;
