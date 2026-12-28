/** Public address of this deployment, for link previews and robots.txt. */
export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && URL.canParse(configured)) return new URL(configured).origin;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return vercel ? `https://${vercel}` : 'http://localhost:3000';
}

/** Search engines are asked to stay away until SITE_INDEXABLE=true, so a private beta stays unlisted. */
export function isIndexable(): boolean {
  return process.env.SITE_INDEXABLE?.trim() === 'true';
}
