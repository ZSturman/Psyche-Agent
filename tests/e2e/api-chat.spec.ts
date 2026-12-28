import { test, expect } from '@playwright/test';

test.describe('/api/chat', () => {
  test('GET returns runtime config JSON', async ({ request }) => {
    const res = await request.get('/api/chat');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty('availability');
    expect(body).toHaveProperty('defaultProvider');
    expect(body).toHaveProperty('defaultModel');
  });

  test('POST rejects unknown provider with 400', async ({ request }) => {
    const res = await request.post('/api/chat', {
      data: { provider: 'nope', model: 'x', messages: [{ role: 'user', content: 'hi' }] },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects empty messages array', async ({ request }) => {
    const res = await request.post('/api/chat', {
      data: { provider: 'groq', model: 'openai/gpt-oss-20b', messages: [] },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects bad origin', async ({ request }) => {
    const res = await request.post('/api/chat', {
      data: {
        provider: 'groq',
        model: 'openai/gpt-oss-20b',
        messages: [{ role: 'user', content: 'hi' }],
      },
      headers: { Origin: 'https://evil.example' },
    });
    expect(res.status()).toBe(403);
  });

  test('pages carry security headers', async ({ request }) => {
    const headers = (await request.get('/')).headers();
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-powered-by']).toBeUndefined();
  });

  test('robots.txt, the sitemap, and the preview image exist', async ({ request }) => {
    for (const path of ['/robots.txt', '/sitemap.xml', '/opengraph-image']) {
      expect((await request.get(path)).status(), path).toBe(200);
    }
  });
});
