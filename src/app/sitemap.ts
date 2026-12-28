import type { MetadataRoute } from 'next';
import { getSiteUrl, isIndexable } from '@/lib/site';

const PATHS = ['/', '/assess', '/import', '/agent', '/support', '/legal/privacy', '/legal/terms', '/legal/responsible-use'];

export default function sitemap(): MetadataRoute.Sitemap {
  return isIndexable() ? PATHS.map((path) => ({ url: `${getSiteUrl()}${path}` })) : [];
}
