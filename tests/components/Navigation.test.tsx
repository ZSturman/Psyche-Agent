import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Navigation from '@/components/ui/Navigation';

const pathnameMock = vi.fn();

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameMock(),
}));

vi.mock('next/link', () => ({
  default: ({ href, children, onClick, ...rest }: { href: string; children: React.ReactNode; className?: string; onClick?: () => void }) => (
    <a href={href} onClick={onClick} {...rest}>{children}</a>
  ),
}));

beforeEach(() => {
  pathnameMock.mockReset();
});

describe('<Navigation />', () => {
  it('renders the primary nav (Chat + Build) and a More menu trigger', () => {
    pathnameMock.mockReturnValue('/');
    render(<Navigation />);
    expect(screen.getByRole('link', { name: 'PsycheAgent' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Chat' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Build' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /More/i })).toBeInTheDocument();
  });

  it('reveals Assess / Import / Profile when the More menu is opened', () => {
    pathnameMock.mockReturnValue('/');
    render(<Navigation />);
    fireEvent.click(screen.getByRole('button', { name: /More/i }));
    expect(screen.getByRole('menuitem', { name: /Assess/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Import/i })).toBeInTheDocument();
    expect(screen.getByRole('menuitem', { name: /Profile/i })).toBeInTheDocument();
  });

  it('marks Chat active when pathname is exactly "/"', () => {
    pathnameMock.mockReturnValue('/');
    render(<Navigation />);
    const chat = screen.getByRole('link', { name: 'Chat' });
    expect(chat.className).toContain('bg-primary/10');
  });

  it('marks the More trigger active when on a secondary route', () => {
    pathnameMock.mockReturnValue('/profile');
    render(<Navigation />);
    const more = screen.getByRole('button', { name: /More/i });
    expect(more.className).toContain('bg-primary/10');
    const chat = screen.getByRole('link', { name: 'Chat' });
    expect(chat.className).not.toContain('bg-primary/10');
  });
});
