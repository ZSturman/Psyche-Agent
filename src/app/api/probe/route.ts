import { NextRequest } from 'next/server';
import { listLocalModels, pickLocalModel } from '@/lib/local-models';
import { isDemoOnly, validateCustomBaseURL } from '@/lib/server/chat-policy';
import { isPublicPreview } from '@/lib/public-preview';
import { isRequestOriginAllowed } from '@/lib/server/origin';
import { checkRateLimit, extractClientIp, hashIp } from '@/lib/server/rate-limit';
import { readBodyWithLimit } from '@/lib/server/read-body';

const RATE_LIMIT = { windowSeconds: 60, max: 20, prefix: 'psyche:probe' };

/**
 * POST /api/probe  { baseURL, apiKey? }
 *
 * Lists the models on a custom OpenAI-compatible server. Only useful when
 * PsycheAgent runs on the user's own computer; a hosted copy refuses local
 * addresses and the browser asks the local server directly instead.
 *
 * POST, so that an API key never ends up in a URL or an access log.
 */
export async function POST(req: NextRequest): Promise<Response> {
  if (!isRequestOriginAllowed(req.headers)) {
    return Response.json({ ok: false, error: 'Origin not allowed.' }, { status: 403 });
  }
  if (isPublicPreview || isDemoOnly()) return Response.json({ ok: false, error: 'Not available here.' }, { status: 403 });
  const limit = await checkRateLimit(await hashIp(extractClientIp(req.headers)), RATE_LIMIT);
  if (!limit.allowed) {
    return Response.json({ ok: false, error: 'Too many attempts. Wait a minute.' }, { status: 429 });
  }

  const read = await readBodyWithLimit(req, 4096);
  let body: { baseURL?: unknown; apiKey?: unknown };
  try {
    if (!read.ok) throw new Error('too large');
    body = JSON.parse(read.text) ?? {};
  } catch {
    return Response.json({ ok: false, error: 'Invalid request.' }, { status: 400 });
  }

  const validation = validateCustomBaseURL(body.baseURL);
  if (!validation.ok || !validation.url) {
    return Response.json({ ok: false, error: validation.reason ?? 'Invalid base URL' }, { status: 400 });
  }

  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  try {
    const { models } = await listLocalModels(validation.url.toString(), apiKey || undefined);
    return Response.json({ ok: true, models, best: pickLocalModel(models)?.id });
  } catch (err) {
    const message = (err as Error).message;
    return Response.json({ ok: false, error: /^HTTP \d+$/.test(message) ? message : 'No answer from that address' });
  }
}
