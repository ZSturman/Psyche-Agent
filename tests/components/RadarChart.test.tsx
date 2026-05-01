import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import ProfileRadarChart from '@/components/profile/RadarChart';

// Recharts uses ResponsiveContainer, which needs a fixed size in jsdom.
vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div data-testid="responsive-mock" style={{ width: 600, height: 300 }}>
        {children}
      </div>
    ),
  };
});

describe('<ProfileRadarChart />', () => {
  it('renders without crashing for valid data', () => {
    const data = [
      { dimension: 'Care', value: 80 },
      { dimension: 'Fairness', value: 60 },
    ];
    const { getByTestId } = render(<ProfileRadarChart data={data} color="#ff0000" />);
    expect(getByTestId('responsive-mock')).toBeInTheDocument();
  });

  it('handles empty data without crashing', () => {
    const { container } = render(<ProfileRadarChart data={[]} color="#000" />);
    expect(container).toBeTruthy();
  });
});
