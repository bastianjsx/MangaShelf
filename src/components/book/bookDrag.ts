import type { DraggableSyntheticListeners } from '@dnd-kit/core';

/** Which side of a book the dragged title will land on. */
export type DropEdge = 'before' | 'after';

export function getDropEdgeClass(edge?: DropEdge): string {
  return edge ? `book-drop-${edge}` : '';
}

/** Keeps Enter and Space free to open a book's details in spine view. */
export function withoutKeyboard(listeners: DraggableSyntheticListeners) {
  return Object.fromEntries(
    Object.entries(listeners ?? {}).filter(([name]) => name !== 'onKeyDown')
  );
}

export interface BookSpot {
  bookId: string;
  rect: DOMRect;
}

/** The title at a point, or the one nearest to it. */
export function findNearestBookId(spots: BookSpot[], x: number, y: number): string | null {
  let nearestId: string | null = null;
  let nearestDistance = Infinity;

  for (const { bookId, rect } of spots) {
    const dx = Math.max(rect.left - x, 0, x - rect.right);
    const dy = Math.max(rect.top - y, 0, y - rect.bottom);
    const distance = dx * dx + dy * dy;
    if (distance < nearestDistance) {
      nearestDistance = distance;
      nearestId = bookId;
    }
  }
  return nearestId;
}
