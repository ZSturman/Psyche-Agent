/**
 * Phase 1 chat origin guard.
 *
 * /api/chat is meant to be invoked from this app's own pages. We accept
 * requests with no Origin header (server-to-server, curl during dev) but
 * reject cross-origin browser requests from unexpected origins to make it
 * harder to embed our app-key endpoint elsewhere.
 *
 * Allowed origins:
 *   - exact match against ALLOWED_ORIGINS env var (comma separated)
 *   - any origin under *.vercel.app  (preview deploys)
 *   - localhost / 127.0.0.1 on any port (dev)
 */

function parseAllowList(): string[] {
  const raw = process.env.ALLOWED_ORIGINS?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function isAllowedOrigin(origin: string | null | undefined): boolean {
  if (!origin) return true; // no Origin header → not a browser cross-origin request
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  const host = url.hostname;
  if (host === 'localhost' || host === '127.0.0.1') return true;
  if (host.endsWith('.vercel.app')) return true;

  const allow = parseAllowList();
  if (allow.length === 0) {
    // No allow-list configured: in production this means "same-origin only,"
    // which we approximate by checking that the host matches the request's
    // own Host header. The route does that comparison directly.
    return false;
  }
  return allow.includes(origin);
}

/**
 * Same-origin check using the request's own Host header. This is the
 * fallback when ALLOWED_ORIGINS is not configured.
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = headers.get('origin');
  if (!origin) return true;
  const host = headers.get('host');
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
