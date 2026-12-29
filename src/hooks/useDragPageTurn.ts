import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

const HOLD_MS = 600;
/** Longer, so there is time to let go before yet another page turns. */
const REPEAT_HOLD_MS = 1100;
/** How close to the shelf's side counts as holding a book against it. */
const EDGE_WIDTH = 14;
/** The pointer has to move this far before a different button can turn another page. */
const REARM_DISTANCE = 12;

export interface Point {
  x: number;
  y: number;
}

export interface PageTurnHint {
  page: number;
  side: 'left' | 'right' | null;
  /** How far down the shelf the pointer is. */
  top: number;
  holdMs: number;
}

/** What the pointer is held over: a step button or shelf side, or a page's own number. */
type TurnTarget = 'prev' | 'next' | number;

interface UseDragPageTurnProps {
  containerRef: RefObject<HTMLElement | null>;
  currentPage: number;
  totalPages: number;
  onTurnPage: (page: number) => void;
}

/** While a book is dragged, holding it over a page button or the shelf's side turns the page. */
export function useDragPageTurn({
  containerRef,
  currentPage,
  totalPages,
  onTurnPage,
}: UseDragPageTurnProps) {
  const [hint, setHint] = useState<PageTurnHint | null>(null);
  const pendingRef = useRef<{ target: TurnTarget; timer: number } | null>(null);
  const lastTurnRef = useRef<{ target: TurnTarget; point: Point } | null>(null);

  const clearPending = useCallback(() => {
    if (!pendingRef.current) return;
    clearTimeout(pendingRef.current.timer);
    pendingRef.current = null;
    setHint(null);
  }, []);

  const stopPageTurn = useCallback(() => {
    clearPending();
    lastTurnRef.current = null;
  }, [clearPending]);

  useEffect(() => stopPageTurn, [stopPageTurn]);

  /** `point` is where the pointer is in the window. */
  const trackPageTurn = useCallback(
    (point: Point) => {
      const container = containerRef.current;
      if (!container || totalPages <= 1) return;

      let target: TurnTarget | null = null;
      let side: PageTurnHint['side'] = null;
      const shelf = container.querySelector('.recessed-bookcase-frame')!.getBoundingClientRect();

      if (point.y >= shelf.top && point.y <= shelf.bottom) {
        if (point.x <= shelf.left + EDGE_WIDTH) side = 'left';
        else if (point.x >= shelf.right - EDGE_WIDTH) side = 'right';
        if (side) target = side === 'left' ? 'prev' : 'next';
      } else {
        for (const button of container.querySelectorAll<HTMLElement>('[data-page-turn]')) {
          const rect = button.getBoundingClientRect();
          if (
            point.x >= rect.left &&
            point.x <= rect.right &&
            point.y >= rect.top &&
            point.y <= rect.bottom
          ) {
            const value = button.dataset.pageTurn!;
            target = value === 'prev' || value === 'next' ? value : Number(value);
            break;
          }
        }
      }

      const lastTurn = lastTurnRef.current;
      if (lastTurn) {
        const moved = Math.hypot(point.x - lastTurn.point.x, point.y - lastTurn.point.y);
        if (moved >= REARM_DISTANCE) {
          lastTurnRef.current = null;
        } else if (target !== lastTurn.target || typeof target === 'number') {
          // The page buttons changed under a still pointer, so this wasn't chosen.
          clearPending();
          return;
        }
      }

      const page = target === 'prev' ? currentPage - 1 : target === 'next' ? currentPage + 1 : target;
      if (target === null || page === null || page === currentPage || page < 1 || page > totalPages) {
        clearPending();
        return;
      }
      if (pendingRef.current?.target === target) return;

      clearPending();
      const holdMs = lastTurnRef.current ? REPEAT_HOLD_MS : HOLD_MS;
      const timer = window.setTimeout(() => {
        pendingRef.current = null;
        lastTurnRef.current = { target, point };
        setHint(null);
        onTurnPage(page);
      }, holdMs);
      pendingRef.current = { target, timer };
      setHint({ page, side, top: point.y - shelf.top, holdMs });
    },
    [containerRef, currentPage, totalPages, onTurnPage, clearPending]
  );

  return { hint, trackPageTurn, stopPageTurn };
}
