import { useCallback, useLayoutEffect, useRef, useState, type RefObject } from 'react';

interface Spot {
  x: number;
  y: number;
}

interface ShelfSnapshot {
  scope: string;
  byItem: Map<string, Spot>;
  byBook: Map<string, Spot>;
}

const GLIDE: KeyframeAnimationOptions = {
  duration: 240,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
};

/** The books on the open page, leaving out a row kept only for the book being dragged. */
export function getShelfBooks(container: HTMLElement) {
  return container.querySelectorAll<HTMLElement>('[data-item-key]:not([data-parked] *)');
}

/** Where each book rests, ignoring any animation or drag still moving it. */
function measureResting(container: HTMLElement, scope: string): ShelfSnapshot {
  const byItem = new Map<string, Spot>();
  const byBook = new Map<string, Spot>();
  const parentSpots = new Map<Element, Spot>();

  const getSpot = (el: HTMLElement): Spot => {
    const parent = el.offsetParent;
    if (!(parent instanceof HTMLElement) || parent === container) {
      return { x: el.offsetLeft, y: el.offsetTop };
    }
    let parentSpot = parentSpots.get(parent);
    if (!parentSpot) {
      parentSpot = getSpot(parent);
      parentSpots.set(parent, parentSpot);
    }
    return {
      x: parentSpot.x + parent.clientLeft + el.offsetLeft,
      y: parentSpot.y + parent.clientTop + el.offsetTop,
    };
  };

  for (const el of getShelfBooks(container)) {
    const spot = getSpot(el);
    byItem.set(el.dataset.itemKey!, spot);
    if (!byBook.has(el.dataset.bookId!)) byBook.set(el.dataset.bookId!, spot);
  }
  return { scope, byItem, byBook };
}

/**
 * Glides books to their new places when `arrangement` changes. The browser runs these
 * animations off the main thread, so they stay smooth while React is busy.
 * A change of `scope` (another page, view or width) places books without gliding.
 */
export function useBookGlide(
  containerRef: RefObject<HTMLElement | null>,
  arrangement: unknown,
  scope: string
) {
  const snapshotRef = useRef<ShelfSnapshot | null>(null);
  const releasedRef = useRef<Map<string, Spot> | null>(null);
  const glidesRef = useRef(new Map<HTMLElement, Animation>());
  const [releaseCount, setReleaseCount] = useState(0);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const previous = snapshotRef.current;
    const released = releasedRef.current;
    const next = measureResting(container, scope);
    snapshotRef.current = next;
    releasedRef.current = null;

    if (
      !previous ||
      previous.scope !== scope ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const glides = glidesRef.current;
    const moves: { el: HTMLElement; dx: number; dy: number; isNew: boolean }[] = [];

    // Reads come first and writes after, so the layout is only worked out once.
    for (const el of getShelfBooks(container)) {
      const key = el.dataset.itemKey!;
      const to = next.byItem.get(key)!;
      let from = released?.get(key) ?? previous.byItem.get(key);
      const isNew = !from;

      if (from && !released && glides.has(el)) {
        // Carry on from where an unfinished glide has got to.
        const [x = 0, y = 0] = getComputedStyle(el).translate.split(' ').map(parseFloat);
        from = { x: from.x + (x || 0), y: from.y + (y || 0) };
      }
      // Spines opening out of a cover, or a cover closing, start from their title's place.
      from ??= previous.byBook.get(el.dataset.bookId!);
      if (!from) continue;

      moves.push({ el, dx: from.x - to.x, dy: from.y - to.y, isNew });
    }

    for (const { el, dx, dy, isNew } of moves) {
      glides.get(el)?.cancel();
      glides.delete(el);
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;

      const glide = el.animate(
        {
          translate: [`${dx}px ${dy}px`, '0px 0px'],
          ...(isNew && { opacity: [0, 1] }),
        },
        GLIDE
      );
      glides.set(el, glide);
      glide.onfinish = () => glides.delete(el);
    }

    for (const el of glides.keys()) {
      if (!el.isConnected) glides.delete(el);
    }
  }, [containerRef, arrangement, scope, releaseCount]);

  /** Call as a drag ends: books then glide from where they are on screen right now. */
  const glideFromScreen = useCallback(
    (heldItemKey?: string, heldElement?: Element | null) => {
      const container = containerRef.current;
      if (!container) return;

      const origin = container.getBoundingClientRect();
      const spots = new Map<string, Spot>();
      const addSpot = (key: string, el: Element) => {
        const rect = el.getBoundingClientRect();
        spots.set(key, { x: rect.left - origin.left, y: rect.top - origin.top });
      };

      for (const el of getShelfBooks(container)) addSpot(el.dataset.itemKey!, el);
      if (heldItemKey && heldElement) addSpot(heldItemKey, heldElement);

      releasedRef.current = spots;
      setReleaseCount((count) => count + 1);
    },
    [containerRef]
  );

  return glideFromScreen;
}
