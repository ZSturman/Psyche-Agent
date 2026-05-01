'use client';

import { useEffect } from 'react';

export default function GlobalRootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[psyche-agent] global error:', error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          padding: '24px',
        }}
      >
        <div style={{ maxWidth: 480, textAlign: 'center' }}>
          <p style={{ fontSize: 12, letterSpacing: 2, textTransform: 'uppercase', color: '#737373' }}>
            Application error
          </p>
          <h1 style={{ marginTop: 12, fontSize: 24, fontWeight: 600 }}>
            Something went wrong
          </h1>
          <p style={{ marginTop: 12, fontSize: 14, color: '#525252' }}>
            The application failed to load. Please refresh the page.
          </p>
          {error?.digest ? (
            <p style={{ marginTop: 16, fontFamily: 'monospace', fontSize: 11, color: '#a3a3a3' }}>
              ref: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 24,
              padding: '8px 16px',
              borderRadius: 6,
              border: 0,
              background: '#171717',
              color: 'white',
              fontSize: 14,
              cursor: 'pointer',
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
