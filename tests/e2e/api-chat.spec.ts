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
      data: { provider: 'groq', model: 'llama-3.1-8b-instant', messages: [] },
    });
    expect(res.status()).toBe(400);
  });

  test('POST rejects bad origin', async ({ request }) => {
    const res = await request.post('/api/chat', {
      data: {
        provider: 'groq',
        model: 'llama-3.1-8b-instant',
        messages: [{ role: 'user', content: 'hi' }],
      },
      headers: { Origin: 'https://evil.example' },
    });
    expect(res.status()).toBe(403);
  });
});
