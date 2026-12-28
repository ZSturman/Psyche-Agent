import type { MetadataRoute } from 'next';
import { getSiteUrl, isIndexable } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  // Pages stay crawlable even when unlisted: a crawler has to load a page to see its noindex tag.
  return {
    rules: { userAgent: '*', allow: '/', disallow: '/api/' },
    ...(isIndexable() ? { sitemap: `${getSiteUrl()}/sitemap.xml` } : {}),
  };
}
