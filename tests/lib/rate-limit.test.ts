import { describe, it, expect } from 'vitest';
import { extractClientIp, hashIp, checkRateLimit } from '@/lib/server/rate-limit';

describe('extractClientIp', () => {
  it('returns first x-forwarded-for entry', () => {
    const h = new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' });
    expect(extractClientIp(h)).toBe('1.2.3.4');
  });

  it('falls back to x-vercel-forwarded-for', () => {
    const h = new Headers({ 'x-vercel-forwarded-for': '9.9.9.9' });
    expect(extractClientIp(h)).toBe('9.9.9.9');
  });

  it('falls back to x-real-ip', () => {
    const h = new Headers({ 'x-real-ip': '10.0.0.1' });
    expect(extractClientIp(h)).toBe('10.0.0.1');
  });

  it('counts an IPv6 /64 as one visitor', () => {
    const ip = (v: string) => extractClientIp(new Headers({ 'x-forwarded-for': v }));
    expect(ip('2001:db8:1:2:aaaa::1')).toBe(ip('2001:db8:1:2:bbbb:cccc::9'));
    expect(ip('2001:db8:1:2::1')).not.toBe(ip('2001:db8:1:3::1'));
  });

  it('returns "unknown" with no headers', () => {
    expect(extractClientIp(new Headers())).toBe('unknown');
  });
});

describe('hashIp', () => {
  it('produces a 16-hex-char digest', async () => {
    const h = await hashIp('1.2.3.4');
    expect(h).toMatch(/^[a-f0-9]{16}$/);
  });

  it('is deterministic within a process', async () => {
    expect(await hashIp('1.2.3.4')).toBe(await hashIp('1.2.3.4'));
  });

  it('differs across IPs', async () => {
    const a = await hashIp('1.2.3.4');
    const b = await hashIp('5.6.7.8');
    expect(a).not.toBe(b);
  });
});

describe('checkRateLimit (in-memory fallback)', () => {
  it('allows up to limit then denies', async () => {
    const cfg = { windowSeconds: 60, max: 3, prefix: `psyche:test:${Math.random()}` };
    const key = 'k1';
    const r1 = await checkRateLimit(key, cfg);
    const r2 = await checkRateLimit(key, cfg);
    const r3 = await checkRateLimit(key, cfg);
    const r4 = await checkRateLimit(key, cfg);
    expect(r1.allowed).toBe(true);
    expect(r2.allowed).toBe(true);
    expect(r3.allowed).toBe(true);
    expect(r4.allowed).toBe(false);
    expect(r4.remaining).toBe(0);
  });

  it('tracks distinct keys independently', async () => {
    const cfg = { windowSeconds: 60, max: 1, prefix: `psyche:test:${Math.random()}` };
    const a = await checkRateLimit('a', cfg);
    const b = await checkRateLimit('b', cfg);
    expect(a.allowed).toBe(true);
    expect(b.allowed).toBe(true);
  });
});
