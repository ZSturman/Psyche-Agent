import { NextRequest } from 'next/server';
import { isAllowedOrigin, isSameOrigin } from '@/lib/server/origin';
import { validateCustomBaseURL } from '@/lib/server/chat-policy';

export const runtime = 'nodejs';

/**
 * GET /api/probe?baseURL=<url>&apiKey=<optional>
 *
 * Server-side connectivity probe for a custom OpenAI-compatible endpoint.
 * Avoids CORS issues that arise when probing directly from the browser.
 * Uses the same SSRF guard (validateCustomBaseURL) as the chat route.
 */
export async function GET(req: NextRequest): Promise<Response> {
  const origin = req.headers.get('origin');
  if (origin && !isAllowedOrigin(origin) && !isSameOrigin(req.headers)) {
    return new Response('Forbidden', { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const rawBaseURL = searchParams.get('baseURL') ?? '';
  const apiKey = searchParams.get('apiKey') ?? '';

  const validation = validateCustomBaseURL(rawBaseURL);
  if (!validation.ok || !validation.url) {
    return Response.json({ ok: false, error: validation.reason ?? 'Invalid base URL' }, { status: 400 });
  }

  const url = `${rawBaseURL.replace(/\/$/, '')}/models`;
  const headers: Record<string, string> = {};
  if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

  try {
    const response = await fetch(url, {
      method: 'GET',
      headers,
      signal: AbortSignal.timeout(5000),
    });

    if (!response.ok) {
      return Response.json({ ok: false, error: `HTTP ${response.status}` });
    }

    const data = (await response.json()) as { data?: { id?: string }[] };
    const models = Array.isArray(data?.data)
      ? data.data.map((m) => m?.id).filter((id): id is string => Boolean(id))
      : [];

    return Response.json({ ok: true, models });
  } catch (err) {
    return Response.json({ ok: false, error: (err as Error)?.message ?? 'Network error' });
  }
}
