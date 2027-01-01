'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BookOpen, ChevronDown, MessageSquare } from 'lucide-react';
import { isPublicPreview } from '@/lib/public-preview';

const PRIMARY_NAV_ITEMS = isPublicPreview ? [
  { href: '/assess', label: 'Questionnaires' },
  { href: '/profile', label: 'My profile' },
] : [
  { href: '/', label: 'Chat' },
  { href: '/agent', label: 'Build' },
];

const SECONDARY_NAV_ITEMS = [
  { href: '/assess', label: 'Assess', description: 'Take in-app questionnaires' },
  { href: '/import', label: 'Import', description: 'Bring in Big Five / HEXACO / RIASEC' },
  { href: '/profile', label: 'Profile', description: 'See your trait radar and provenance' },
];

export default function Navigation() {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);
  const moreButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      setMoreOpen(false);
      moreButtonRef.current?.focus();
    }
    if (!moreOpen) return;
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [moreOpen]);

  const isMoreActive = SECONDARY_NAV_ITEMS.some(({ href }) => pathname.startsWith(href));

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-card/92 backdrop-blur-md">
      <nav aria-label="Primary" className={`mx-auto flex h-14 items-center justify-between gap-2 px-3 min-[360px]:px-4 sm:gap-4 sm:px-6 ${isPublicPreview ? 'max-w-5xl' : 'max-w-3xl'}`}>
        <Link href="/" className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
          {/* On the narrowest phones the name alone has to do, or the menu runs off the side. */}
          <span className="hidden h-7 w-7 items-center min-[360px]:flex justify-center rounded-lg bg-primary/10 text-primary">
            {isPublicPreview ? <BookOpen className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
          </span>
          PsycheAgent
        </Link>
        <div className="flex items-center gap-0.5">
          {PRIMARY_NAV_ITEMS.map(({ href, label }) => {
            const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex items-center rounded-lg px-2 sm:px-2.5 text-xs font-medium transition-colors sm:text-sm ${isPublicPreview ? 'min-h-11' : 'py-1.5'} ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                }`}
              >
                {label}
              </Link>
            );
          })}

          {!isPublicPreview && <div ref={moreRef} className="relative">
            <button
              ref={moreButtonRef}
              type="button"
              onClick={() => setMoreOpen((s) => !s)}
              aria-expanded={moreOpen}
              className={`inline-flex items-center gap-0.5 rounded-lg px-2 py-1.5 sm:px-2.5 text-xs font-medium transition-colors sm:text-sm ${
                isMoreActive
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              }`}
            >
              More
              <ChevronDown className="h-3 w-3" />
            </button>
            {moreOpen ? (
              <div
                className="absolute right-0 top-full z-50 mt-1 w-60 overflow-hidden rounded-xl border border-border bg-card shadow-lg"
              >
                {SECONDARY_NAV_ITEMS.map(({ href, label, description }) => {
                  const isActive = pathname.startsWith(href);
                  return (
                    <Link
                      key={href}
                      href={href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMoreOpen(false)}
                      className={`block px-3 py-2 text-xs transition-colors hover:bg-muted ${
                        isActive ? 'bg-muted/60 text-primary' : 'text-foreground'
                      }`}
                    >
                      <div className="font-medium">{label}</div>
                      <div className="text-[11px] text-muted-foreground">{description}</div>
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>}
        </div>
      </nav>
    </header>
  );
}

