/**
 * Origin guard for the API routes, which exist to serve this app's own pages.
 *
 * Accepted origins:
 *   - the request's own host (same origin)
 *   - exact matches in ALLOWED_ORIGINS (comma separated)
 *   - this deployment's own Vercel URLs (never all of *.vercel.app, which
 *     anyone can deploy to)
 *   - localhost, outside production
 *
 * This stops other websites from using the API through a visitor's browser. It
 * is not authentication: a script can send any Origin it likes. The demo budget
 * and rate limits are what bound that.
 */

function allowedOrigins(): Set<string> {
  const fromList = (process.env.ALLOWED_ORIGINS ?? '').split(',');
  const fromVercel = [
    process.env.VERCEL_URL,
    process.env.VERCEL_BRANCH_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL,
  ].map((host) => (host ? `https://${host}` : ''));
  return new Set([...fromList, ...fromVercel].map((s) => s.trim().replace(/\/$/, '')).filter(Boolean));
}

export function isAllowedOrigin(origin: string | null | undefined): boolean {
  if (!origin) return true; // Not a cross-origin browser request.
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  if (process.env.NODE_ENV !== 'production' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')) {
    return true;
  }
  return allowedOrigins().has(origin);
}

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

export function isRequestOriginAllowed(headers: Headers): boolean {
  return isAllowedOrigin(headers.get('origin')) || isSameOrigin(headers);
}
