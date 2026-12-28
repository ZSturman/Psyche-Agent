import { ImageResponse } from 'next/og';

export const alt = 'PsycheAgent: talk with AI characters that see the world differently';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 96,
          background: '#1f3b5b',
          color: '#ffffff',
        }}
      >
        <div style={{ fontSize: 40, color: '#d9b56d' }}>PsycheAgent</div>
        <div style={{ marginTop: 24, fontSize: 76, lineHeight: 1.1, maxWidth: 950 }}>
          Talk with AI characters that see the world differently
        </div>
      </div>
    ),
    size
  );
}
