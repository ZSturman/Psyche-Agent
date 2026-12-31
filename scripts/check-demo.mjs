/**
 * Checks the settings for a copy that other people will use, before it is deployed.
 *   npm run demo:check -- my-demo.env
 * Reads the file only. Contacts nobody, and never prints a value that could be secret.
 */
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const file = process.argv[2];
if (!file) {
  console.error('Name the file with your settings: npm run demo:check -- my-demo.env');
  process.exit(1);
}
const env = parseEnv(readFileSync(file, 'utf8'));
const value = (name) => env[name]?.trim() ?? '';
const on = (name) => ['1', 'true'].includes(value(name).toLowerCase());
const number = (name, fallback) => (value(name) === '' ? fallback : Number(value(name)));
const KEYS = { groq: 'GROQ_API_KEY', openai: 'OPENAI_API_KEY', anthropic: 'ANTHROPIC_API_KEY', mistral: 'MISTRAL_API_KEY', google: 'GOOGLE_API_KEY', cloudflare: 'CLOUDFLARE_API_TOKEN' };
const providers = value('APP_KEY_PROVIDERS').split(',').map((p) => p.trim()).filter(Boolean);
const keys = Object.entries(KEYS).filter(([, name]) => value(name));

const checks = [
  [on('DEMO_ONLY'), 'DEMO_ONLY=true, so visitors cannot use other models or servers'],
  [on('DEMO_INVITES') || value('DEMO_ACCESS_CODE').length >= 16, 'DEMO_INVITES=true, or an access code of at least 16 characters'],
  [providers.length === 1 && keys.length === 1 && keys[0][0] === providers[0], 'exactly one provider, with only its key present'],
  [providers[0] !== 'cloudflare' || /^[0-9a-f]{32}$/i.test(value('CLOUDFLARE_ACCOUNT_ID')) || /^https:\/\/[a-z0-9.-]+\/ai\/v1$/i.test(value('CLOUDFLARE_AI_URL')), 'with Cloudflare, CLOUDFLARE_AI_URL (your Worker, ending in /ai/v1) or CLOUDFLARE_ACCOUNT_ID'],
  [providers[0] !== 'google', 'not Google: its free plan may use messages to improve products, and people may read them'],
  [value('DEMO_MODEL') !== '' && value('DEMO_MODEL') === value('DEMO_MODEL_TESTED'), 'DEMO_MODEL named, and named again in DEMO_MODEL_TESTED after it passed docs/MODEL_SAFETY.md'],
  [number('DEMO_DAILY_USD_LIMIT', 0.5) <= 0.5, 'DEMO_DAILY_USD_LIMIT at or below $0.50'],
  [number('DEMO_MONTHLY_USD_LIMIT', 5) <= 5, 'DEMO_MONTHLY_USD_LIMIT at or below $5'],
  [number('DEMO_DAILY_MESSAGES_PER_VISITOR', 20) <= 20, 'at most 20 messages a day for each tester'],
  [number('APP_KEY_DAILY_CEILING', 500) <= 500, 'at most 500 messages a day for everyone'],
  [/^https:\/\//.test(value('UPSTASH_REDIS_REST_URL')) && value('UPSTASH_REDIS_REST_TOKEN') !== '', 'an https Redis address and its token, for counting and invitations'],
  [/^[0-9a-f]{32,}$/i.test(value('IP_HASH_SALT')), 'IP_HASH_SALT, from: openssl rand -hex 32'],
  [/^https:\/\//.test(value('NEXT_PUBLIC_SITE_URL')), 'NEXT_PUBLIC_SITE_URL starts with https://'],
  [value('NEXT_PUBLIC_FEEDBACK_EMAIL') !== '' || value('NEXT_PUBLIC_FEEDBACK_ENDPOINT') !== '', 'a private way to send feedback (otherwise people are sent to public GitHub issues)'],
  ...['SITE_INDEXABLE', 'ALLOW_LOCAL_LLM_PROXY', 'ALLOWED_LLM_HOSTS', 'DEMO_ALLOW_MEMORY_STORE', 'LOCAL_AI_BASE_URL', 'DEMO_LOCAL_MODEL', 'EXTRA_MODELS'].map((name) => [value(name) === '', `${name} is not set`]),
];
for (const [ok, text] of checks) console.log(`${ok ? 'ok      ' : 'PROBLEM '} ${text}`);
const problems = checks.filter(([ok]) => !ok).length;
console.log(problems ? `\n${problems} to fix.` : '\nThe settings are consistent. Still to do by hand: a hard spending limit at the provider, and the steps in docs/PRIVATE_BETA_CHECKLIST.md.');
process.exitCode = problems ? 1 : 0;
