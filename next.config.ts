import { execFileSync } from 'node:child_process';
import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV === 'development';

function originOf(url: string | undefined): string {
  try {
    return url ? new URL(url).origin : '';
  } catch {
    return '';
  }
}

const contentSecurityPolicy = [
  "default-src 'self'",
  // Next.js inlines its bootstrap data, and these pages are static, so a per-request nonce is not possible.
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval' https://va.vercel-scripts.com" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  // localhost: a hosted copy lets the browser talk to a model server on the visitor's own computer.
  ['connect-src', "'self'", 'http://localhost:*', 'http://127.0.0.1:*', isDev ? 'ws:' : '', originOf(process.env.NEXT_PUBLIC_FEEDBACK_ENDPOINT)]
    .filter(Boolean)
    .join(' '),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

/**
 * The commit a build was made from, written into every page, so that a running copy can be
 * compared with the repository. A host that receives files without Git gets it as BUILD_COMMIT.
 */
function buildId(): string | null {
  if (process.env.BUILD_COMMIT) return process.env.BUILD_COMMIT;
  try {
    const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
    const edited = git('status', '--porcelain', '--', 'src', 'public', 'package.json', 'package-lock.json', 'next.config.ts');
    return git('rev-parse', '--short=12', 'HEAD') + (edited ? `-edited-${Date.now().toString(36)}` : '');
  } catch {
    return null;
  }
}

const nextConfig: NextConfig = {
  generateBuildId: buildId,
  poweredByHeader: false,
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
