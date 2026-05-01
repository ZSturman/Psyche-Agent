import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import Navigation from '@/components/ui/Navigation';

const pathnameMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameMock(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; className?: string }) => (
    <a href={href} {...rest}>{children}</a>
  ),
}));

beforeEach(() => {
  pathnameMock.mockReset();
});

describe('<Navigation />', () => {
  it('renders all nav items', () => {
    pathnameMock.mockReturnValue('/');
    render(<Navigation />);
    expect(screen.getByRole('link', { name: 'PsycheAgent' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Assess' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Import' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Profile' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Workbench' })).toBeInTheDocument();
  });

  it('marks the home link active only when pathname is exactly "/"', () => {
    pathnameMock.mockReturnValue('/');
    render(<Navigation />);
    const chat = screen.getByRole('link', { name: 'Chat' });
    expect(chat.className).toContain('bg-primary/10');
  });

  it('marks "Profile" active when pathname starts with /profile', () => {
    pathnameMock.mockReturnValue('/profile');
    render(<Navigation />);
    const profile = screen.getByRole('link', { name: 'Profile' });
    expect(profile.className).toContain('bg-primary/10');
    const chat = screen.getByRole('link', { name: 'Chat' });
    expect(chat.className).not.toContain('bg-primary/10');
  });
});
