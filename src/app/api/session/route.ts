import type { NextRequest } from 'next/server';
import { closeSession, openSession, SESSION_COOKIE, SESSION_SECONDS } from '@/lib/server/invites';
import { isRequestOriginAllowed } from '@/lib/server/origin';
import { checkRateLimit, extractClientIp, hashIp } from '@/lib/server/rate-limit';
import { readBodyWithLimit } from '@/lib/server/read-body';
import { isPublicPreview } from '@/lib/public-preview';

/** Low, because a wrong code is either a typing mistake or a guess. */
const RATE_LIMIT = { windowSeconds: 10 * 60, max: 10, prefix: 'psyche:session' };

function reply(status: number, body: object, cookie?: string): Response {
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...(cookie ? { 'Set-Cookie': cookie } : {}) } });
}

function sessionCookie(req: NextRequest, value: string, maxAge: number): string {
  const https = (req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol).startsWith('https');
  return `${SESSION_COOKIE}=${value}; Path=/api; Max-Age=${maxAge}; HttpOnly; SameSite=Strict${https ? '; Secure' : ''}`;
}

/** POST /api/session { code }: exchanges an access code for a session cookie. */
export async function POST(req: NextRequest): Promise<Response> {
  if (isPublicPreview) return reply(403, { error: 'Not available here.' });
  if (!isRequestOriginAllowed(req.headers)) return reply(403, { error: 'Origin not allowed.' });
  const limit = await checkRateLimit(await hashIp(extractClientIp(req.headers)), RATE_LIMIT);
  if (!limit.allowed) return reply(429, { error: 'Too many attempts. Wait ten minutes and try again.' });

  const read = await readBodyWithLimit(req, 1024);
  let code: unknown;
  try {
    code = read.ok ? JSON.parse(read.text)?.code : undefined;
  } catch {
    code = undefined;
  }
  if (typeof code !== 'string') return reply(400, { error: 'Enter your access code.' });

  try {
    const token = await openSession(code);
    if (!token) return reply(401, { error: 'That code is not valid, or has already been used as often as it can be.' });
    return reply(200, { ok: true }, sessionCookie(req, token, SESSION_SECONDS));
  } catch (err) {
    console.warn('[psyche-agent] session store failed:', (err as Error).message);
    return reply(503, { error: 'Codes cannot be checked right now. Try again in a moment.' });
  }
}

/** DELETE /api/session: ends the session. */
export async function DELETE(req: NextRequest): Promise<Response> {
  if (isPublicPreview) return reply(403, { error: 'Not available here.' });
  if (!isRequestOriginAllowed(req.headers)) return reply(403, { error: 'Origin not allowed.' });
  await closeSession(req.cookies.get(SESSION_COOKIE)?.value).catch(() => {});
  return reply(200, { ok: true }, sessionCookie(req, '', 0));
}
