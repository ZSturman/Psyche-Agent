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

const nextConfig: NextConfig = {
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
