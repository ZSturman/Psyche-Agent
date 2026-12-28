import { describe, it, expect, afterEach, vi } from 'vitest';
import { isAllowedOrigin, isSameOrigin } from '@/lib/server/origin';

describe('isAllowedOrigin', () => {
  const original = { ...process.env };
  afterEach(() => {
    process.env = { ...original };
  });

  it('returns true when no Origin header is provided', () => {
    expect(isAllowedOrigin(null)).toBe(true);
    expect(isAllowedOrigin(undefined)).toBe(true);
  });

  it('allows localhost', () => {
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true);
    expect(isAllowedOrigin('http://127.0.0.1:5173')).toBe(true);
  });

  it('allows only this deployment on vercel.app, not every project there', () => {
    process.env.VERCEL_URL = 'psyche-abc123.vercel.app';
    expect(isAllowedOrigin('https://psyche-abc123.vercel.app')).toBe(true);
    expect(isAllowedOrigin('https://someone-else.vercel.app')).toBe(false);
  });

  it('does not allow localhost in production', () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(isAllowedOrigin('http://localhost:3000')).toBe(false);
    vi.unstubAllEnvs();
  });

  it('rejects unrelated origins by default', () => {
    delete process.env.ALLOWED_ORIGINS;
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
  });

  it('rejects malformed origins', () => {
    expect(isAllowedOrigin('not-a-url')).toBe(false);
  });

  it('honors ALLOWED_ORIGINS allow-list', () => {
    process.env.ALLOWED_ORIGINS = 'https://psyche.example, https://other.example';
    expect(isAllowedOrigin('https://psyche.example')).toBe(true);
    expect(isAllowedOrigin('https://nope.example')).toBe(false);
  });
});

describe('isSameOrigin', () => {
  it('returns true when no origin header is set', () => {
    const headers = new Headers({ host: 'example.com' });
    expect(isSameOrigin(headers)).toBe(true);
  });

  it('returns true when origin host matches host header', () => {
    const headers = new Headers({ host: 'example.com', origin: 'https://example.com' });
    expect(isSameOrigin(headers)).toBe(true);
  });

  it('returns false when origin host differs from host header', () => {
    const headers = new Headers({ host: 'example.com', origin: 'https://evil.example' });
    expect(isSameOrigin(headers)).toBe(false);
  });

  it('returns false on malformed origin', () => {
    const headers = new Headers({ host: 'example.com', origin: 'not-a-url' });
    expect(isSameOrigin(headers)).toBe(false);
  });
});
