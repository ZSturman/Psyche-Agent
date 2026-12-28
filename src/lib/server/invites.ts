/**
 * Who may use the shared demo.
 *
 * A visitor exchanges a code for a session. The code is either DEMO_ACCESS_CODE,
 * which everyone shares, or a personal invitation created with
 * `npm run local -- invite`. The session is an HttpOnly cookie, so scripts in the
 * page cannot read it, and only hashes of codes and sessions are stored.
 * Changing the shared code or deleting an invitation ends its sessions.
 */
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { isRedisConfigured, redisPipeline } from '@/lib/server/redis';

export const SESSION_COOKIE = 'psyche_session';
export const SESSION_SECONDS = 14 * 24 * 60 * 60;

const INVITE = 'psyche:invite:';
const INVITE_USES = 'psyche:invite-uses:';
const SESSION = 'psyche:session:';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

/** People retype codes, so case, spaces, and dashes do not matter in an invitation. */
const inviteHash = (code: string) => hash(code.toUpperCase().replace(/[^A-Z0-9]/g, ''));

/** Only for a single server without Redis. On globalThis, because each route may get its own copy of this module. */
const globals = globalThis as { psycheSessions?: Map<string, { value: string; expiresAt: number }> };
const memory = (globals.psycheSessions ??= new Map());

async function get(key: string): Promise<string | null> {
  if (isRedisConfigured()) return (await redisPipeline([['GET', key]]))[0] as string | null;
  const entry = memory.get(key);
  return entry && entry.expiresAt > Date.now() ? entry.value : null;
}

async function set(key: string, value: string, seconds: number): Promise<void> {
  if (isRedisConfigured()) await redisPipeline([['SET', key, value, 'EX', String(seconds)]]);
  else memory.set(key, { value, expiresAt: Date.now() + seconds * 1000 });
}

function sharedCodeHash(): string | null {
  const code = process.env.DEMO_ACCESS_CODE?.trim();
  return code ? hash(code) : null;
}

/** Personal invitations live in Redis, so they need it. */
function invitesEnabled(): boolean {
  return process.env.DEMO_INVITES === 'true';
}

export function isAccessRestricted(): boolean {
  return sharedCodeHash() !== null || invitesEnabled();
}

const sameHash = (a: string, b: string | null) => b !== null && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Checks a code and returns a new session token, or null if the code is not valid. Throws if the store fails. */
export async function openSession(code: string): Promise<string | null> {
  const given = code.trim();
  if (!given || given.length > 200) return null;
  let record: { shared: string } | { invite: string } | null = null;

  if (sameHash(hash(given), sharedCodeHash())) {
    record = { shared: hash(given) };
  } else if (invitesEnabled() && isRedisConfigured()) {
    const id = inviteHash(given);
    const invite = await get(INVITE + id);
    if (!invite) return null;
    const [uses] = await redisPipeline([
      ['INCR', INVITE_USES + id],
      ['EXPIRE', INVITE_USES + id, String(400 * 24 * 60 * 60), 'NX'],
    ]);
    if (Number(uses) > Number(JSON.parse(invite).maxUses)) {
      await redisPipeline([['INCRBY', INVITE_USES + id, '-1']]);
      return null;
    }
    record = { invite: id };
  }
  if (!record) return null;

  const token = randomBytes(32).toString('base64url');
  await set(SESSION + hash(token), JSON.stringify(record), SESSION_SECONDS);
  return token;
}

/**
 * The visitor's access, or null if they need a code. `countAs` identifies an
 * invited person for daily limits, so changing networks does not reset them.
 */
export async function checkAccess(token: string | undefined): Promise<{ countAs?: string } | null> {
  if (!isAccessRestricted()) return {};
  if (!token) return null;
  const raw = await get(SESSION + hash(token));
  if (!raw) return null;
  const record = JSON.parse(raw) as { shared?: string; invite?: string };
  if (record.invite) {
    return invitesEnabled() && (await get(INVITE + record.invite)) ? { countAs: `invite-${record.invite.slice(0, 16)}` } : null;
  }
  return record.shared && sameHash(record.shared, sharedCodeHash()) ? {} : null;
}

export async function closeSession(token: string | undefined): Promise<void> {
  if (!token) return;
  const key = SESSION + hash(token);
  if (isRedisConfigured()) await redisPipeline([['DEL', key]]);
  else memory.delete(key);
}
