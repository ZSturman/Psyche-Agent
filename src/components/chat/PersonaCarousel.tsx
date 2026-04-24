'use client';

import { useCallback, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ChatTargetOption } from '@/lib/chat-targets';

interface PersonaCarouselProps {
  targets: ChatTargetOption[];
  activeTargetId: string;
  onSelect: (targetId: string) => void;
  disabled?: boolean;
  variant?: 'welcome' | 'compact';
}

export default function PersonaCarousel({
  targets,
  activeTargetId,
  onSelect,
  disabled = false,
  variant = 'compact',
}: PersonaCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<number | null>(null);

  const activeIndex = targets.findIndex((t) => t.targetId === activeTargetId);

  const goTo = useCallback(
    (dir: 1 | -1) => {
      const next = activeIndex + dir;
      if (next >= 0 && next < targets.length) onSelect(targets[next].targetId);
    },
    [activeIndex, onSelect, targets],
  );

  // Keyboard navigation for the carousel container
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(1); }
    },
    [goTo],
  );

  // Touch swipe support
  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartRef.current = e.touches[0].clientX;
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartRef.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartRef.current;
    if (Math.abs(diff) > 40) goTo(diff > 0 ? -1 : 1);
    touchStartRef.current = null;
  };

  // ── Compact variant (used inside conversation view) ──────────────────
  if (variant === 'compact') {
    return (
      <div
        ref={scrollRef}
        className="flex gap-3 overflow-x-auto px-4 py-3 sm:px-6"
        style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {targets.map((target) => {
          const isActive = target.targetId === activeTargetId;
          const avatar = target.avatar;
          const gradient = avatar
            ? `linear-gradient(135deg, ${avatar.gradient[0]}, ${avatar.gradient[1]})`
            : 'linear-gradient(135deg, var(--primary), var(--accent))';

          return (
            <button
              key={target.targetId}
              onClick={() => onSelect(target.targetId)}
              disabled={disabled}
              style={{ scrollSnapAlign: 'start' }}
              className={`group flex w-44 shrink-0 flex-col rounded-2xl border p-4 text-left transition-all duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
              } ${
                isActive
                  ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary'
                  : 'border-border bg-card hover:border-primary/40 hover:bg-muted/50'
              }`}
            >
              <div
                className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl text-2xl shadow-sm"
                style={{ background: gradient }}
                aria-hidden="true"
              >
                {avatar?.emoji ?? '🤖'}
              </div>
              <div className="min-w-0 flex-1">
                <div className={`truncate text-sm font-semibold ${isActive ? 'text-primary' : 'text-foreground'}`}>
                  {target.label}
                </div>
                <div className="mt-0.5 text-xs font-medium text-muted-foreground">{target.summaryTag}</div>
              </div>
            </button>
          );
        })}
      </div>
    );
  }

  // ── Welcome variant (centered carousel, the focal point) ─────────────
  return (
    <div
      className="relative w-full select-none"
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      tabIndex={0}
      role="listbox"
      aria-label="Choose a persona"
    >
      {/* Carousel track */}
      <div className="flex items-center justify-center overflow-hidden py-4" style={{ minHeight: 220 }}>
        <div
          className="flex items-center transition-transform duration-300 ease-out"
          style={{ transform: `translateX(${-activeIndex * 0}px)` }}
        >
          {targets.map((target, i) => {
            const offset = i - activeIndex;
            const isActive = offset === 0;
            const isAdjacent = Math.abs(offset) === 1;
            const isVisible = Math.abs(offset) <= 2;

            if (!isVisible) return <div key={target.targetId} className="w-0 shrink-0" />;

            const avatar = target.avatar;
            const gradient = avatar
              ? `linear-gradient(135deg, ${avatar.gradient[0]}, ${avatar.gradient[1]})`
              : 'linear-gradient(135deg, var(--primary), var(--accent))';

            const scale = isActive ? 1 : isAdjacent ? 0.82 : 0.68;
            const opacity = isActive ? 1 : isAdjacent ? 0.5 : 0.25;
            const translateX = offset * (isActive ? 0 : isAdjacent ? 140 : 220);
            const zIndex = isActive ? 30 : isAdjacent ? 20 : 10;

            return (
              <button
                key={target.targetId}
                onClick={() => onSelect(target.targetId)}
                disabled={disabled}
                role="option"
                aria-selected={isActive}
                className={`absolute flex w-56 flex-col items-center rounded-2xl p-6 text-center transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                } ${
                  isActive
                    ? 'border border-primary/30 bg-card shadow-lg'
                    : 'border border-transparent bg-card/60'
                }`}
                style={{
                  transform: `translateX(${translateX}px) scale(${scale})`,
                  opacity,
                  zIndex,
                  pointerEvents: isVisible ? 'auto' : 'none',
                }}
              >
                <div
                  className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm"
                  style={{ background: gradient }}
                  aria-hidden="true"
                >
                  {avatar?.emoji ?? '🤖'}
                </div>
                <div className={`text-base font-semibold ${isActive ? 'text-foreground' : 'text-foreground/70'}`}>
                  {target.label}
                </div>
                <div className="mt-1 text-xs font-medium text-muted-foreground">
                  {target.summaryTag}
                </div>
                {isActive && (
                  <p className="mt-3 line-clamp-1 text-sm leading-5 text-muted-foreground">
                    {target.description}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Navigation arrows */}
      {activeIndex > 0 && (
        <button
          onClick={() => goTo(-1)}
          aria-label="Previous persona"
          className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground sm:left-4"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {activeIndex < targets.length - 1 && (
        <button
          onClick={() => goTo(1)}
          aria-label="Next persona"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-2 text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground sm:right-4"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {/* Dot indicators */}
      <div className="flex justify-center gap-1.5 pt-2">
        {targets.map((target, i) => (
          <button
            key={target.targetId}
            onClick={() => onSelect(target.targetId)}
            aria-label={`Select ${target.label}`}
            className={`h-1.5 rounded-full transition-all duration-300 ${
              i === activeIndex
                ? 'w-6 bg-primary'
                : 'w-1.5 bg-muted-foreground/25 hover:bg-muted-foreground/40'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
