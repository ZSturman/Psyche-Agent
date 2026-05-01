import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const trackMock = vi.fn();

vi.mock('@vercel/analytics', () => ({
  track: (...args: unknown[]) => trackMock(...args),
}));

describe('lib/analytics', () => {
  beforeEach(() => {
    trackMock.mockReset();
    vi.resetModules();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards the event and properties to the underlying SDK in browser', async () => {
    // jsdom test env already provides window; explicit stub is unnecessary.
    const { track } = await import('../../src/lib/analytics');
    track('chat_started', { provider: 'groq', credentialMode: 'app' });
    expect(trackMock).toHaveBeenCalledTimes(1);
    expect(trackMock).toHaveBeenCalledWith('chat_started', {
      provider: 'groq',
      credentialMode: 'app',
    });
  });

  it('is a no-op when window is undefined (SSR)', async () => {
    vi.stubGlobal('window', undefined);
    const { track } = await import('../../src/lib/analytics');
    track('feedback_submitted');
    expect(trackMock).not.toHaveBeenCalled();
  });

  it('swallows errors thrown by the underlying SDK', async () => {
    trackMock.mockImplementationOnce(() => {
      throw new Error('analytics is down');
    });
    const { track } = await import('../../src/lib/analytics');
    expect(() => track('profile_exported')).not.toThrow();
    expect(trackMock).toHaveBeenCalledTimes(1);
  });
});
