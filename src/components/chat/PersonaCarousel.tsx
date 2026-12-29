'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ChatTargetOption } from '@/lib/chat-targets';

interface PersonaCarouselProps {
  targets: ChatTargetOption[];
  activeTargetId: string;
  onSelect: (targetId: string) => void;
  disabled?: boolean;
  variant?: 'welcome' | 'compact';
}

// Order tag chips with the most useful filters first.
const TAG_DISPLAY_ORDER = [
  'left', 'right', 'right-libertarian', 'centrist',
  'religious', 'secular',
  'feminist', 'lgbtq', 'activist',
  'working-class', 'rural', 'urban', 'youth',
  'christian', 'muslim', 'buddhist', 'catholic',
  'union', 'tech', 'climate', 'anti-capitalist', 'populist',
  'frame', 'neutral',
];

function sortTags(tags: string[]): string[] {
  return [...tags].sort((a, b) => {
    const ai = TAG_DISPLAY_ORDER.indexOf(a);
    const bi = TAG_DISPLAY_ORDER.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
}

export default function PersonaCarousel({
  targets,
  activeTargetId,
  onSelect,
  disabled = false,
  variant = 'compact',
}: PersonaCarouselProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const allTags = useMemo(() => {
    const set = new Set<string>();
    for (const t of targets) {
      if (t.tags) for (const tag of t.tags) set.add(tag);
    }
    return sortTags(Array.from(set));
  }, [targets]);

  const visibleTargets = useMemo(() => {
    if (!activeTag) return targets;
    return targets.filter((t) => t.tags?.includes(activeTag));
  }, [targets, activeTag]);

  // Fall back to full list if a filter removes everything.
  const effectiveTargets = visibleTargets.length > 0 ? visibleTargets : targets;

  const activeIndex = effectiveTargets.findIndex((t) => t.targetId === activeTargetId);
  const safeActiveIndex = activeIndex === -1 ? 0 : activeIndex;

  const handleTagClick = (tag: string) => {
    const next = activeTag === tag ? null : tag;
    setActiveTag(next);
    // If the current active target is not in the new filtered set, select the first that is.
    if (next) {
      const filtered = targets.filter((t) => t.tags?.includes(next));
      if (filtered.length > 0 && !filtered.some((t) => t.targetId === activeTargetId)) {
        onSelect(filtered[0].targetId);
      }
    }
  };

  const goTo = useCallback(
    (dir: 1 | -1) => {
      const next = safeActiveIndex + dir;
      if (next >= 0 && next < effectiveTargets.length) onSelect(effectiveTargets[next].targetId);
    },
    [safeActiveIndex, onSelect, effectiveTargets],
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
    touchStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartRef.current === null) return;
    const diff = e.changedTouches[0].clientX - touchStartRef.current.x;
    const drop = e.changedTouches[0].clientY - touchStartRef.current.y;
    // Mostly sideways, so scrolling the page does not change the persona.
    if (Math.abs(diff) > 40 && Math.abs(diff) > Math.abs(drop) * 1.5) goTo(diff > 0 ? -1 : 1);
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
              aria-pressed={isActive}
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
      role="group"
      aria-label="Choose a persona"
    >
      {/* Tag filter chips */}
      {allTags.length > 0 ? (
        <div className="mb-2 flex items-center gap-1.5 overflow-x-auto px-1 py-1 sm:flex-wrap sm:justify-center sm:px-6"
          style={{ scrollbarWidth: 'none' }}>
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            aria-pressed={activeTag === null}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
              activeTag === null
                ? 'bg-primary text-primary-foreground'
                : 'border border-border text-muted-foreground hover:bg-muted'
            }`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => handleTagClick(tag)}
              aria-pressed={activeTag === tag}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                activeTag === tag
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border text-muted-foreground hover:bg-muted'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>
      ) : null}

      {/* Carousel track */}
      <div className="relative h-64 overflow-hidden">
          {effectiveTargets.map((target, i) => {
            const offset = i - safeActiveIndex;
            const isActive = offset === 0;
            const isAdjacent = Math.abs(offset) === 1;
            const isVisible = Math.abs(offset) <= 2;

            if (!isVisible) return null;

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
                aria-pressed={isActive}
                tabIndex={isActive ? 0 : -1}
                className={`absolute left-1/2 top-1/2 flex w-56 flex-col items-center rounded-2xl p-6 text-center transition-all duration-300 ease-out focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  disabled ? 'cursor-not-allowed' : 'cursor-pointer'
                } ${
                  isActive
                    ? 'border border-primary/30 bg-card shadow-lg'
                    : 'border border-transparent bg-card/60'
                }`}
                style={{
                  transform: `translate(calc(-50% + ${translateX}px), -50%) scale(${scale})`,
                  opacity,
                  zIndex,
                }}
              >
                <div
                  className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl text-3xl shadow-sm"
                  style={{ background: gradient }}
                  aria-hidden="true"
                >
                  {avatar?.emoji ?? '🤖'}
                </div>
                <div className={`text-base font-semibold ${isActive ? 'text-foreground' : 'text-foreground'}`}>
                  {target.label}
                </div>
                <div className="mt-1 text-xs font-medium text-muted-foreground">
                  {target.summaryTag}
                </div>
                {isActive && (
                  <p className="mt-3 line-clamp-2 text-sm leading-5 text-muted-foreground">
                    {target.description}
                  </p>
                )}
              </button>
            );
          })}
      </div>

      {/* Navigation arrows */}
      {safeActiveIndex > 0 && (
        <button
          onClick={() => goTo(-1)}
          aria-label="Previous persona"
          className="absolute left-0 top-1/2 z-40 -translate-y-1/2 rounded-full bg-card/80 p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:left-4"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
      )}
      {safeActiveIndex < effectiveTargets.length - 1 && (
        <button
          onClick={() => goTo(1)}
          aria-label="Next persona"
          className="absolute right-0 top-1/2 z-40 -translate-y-1/2 rounded-full bg-card/80 p-2.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:right-4"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      )}

      {/* Dot indicators */}
      <div className="flex justify-center pt-2">
        {effectiveTargets.map((target, i) => (
          <button
            key={target.targetId}
            onClick={() => onSelect(target.targetId)}
            aria-label={`Select ${target.label}`}
            tabIndex={-1}
            disabled={disabled}
            className="group flex h-6 items-center px-[3px]"
          >
            <span
              className={`h-1.5 rounded-full transition-all duration-300 ${
                i === safeActiveIndex ? 'w-6 bg-primary' : 'w-1.5 bg-muted-foreground/40 group-hover:bg-muted-foreground'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  );
}
