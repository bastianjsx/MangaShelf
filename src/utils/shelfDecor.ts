import type { ShelfDisplayMode } from '../types/book.ts';
import { SPINE_SLOT_WIDTH, hashString } from './spineUtils.ts';

export type ShelfDecorationKind = 'cat' | 'mug' | 'books';

export const DECORATION_WIDTHS: Record<ShelfDecorationKind, number> = {
  cat: 128,
  books: 84,
  mug: 50,
};

const MIN_EMPTY_SLOTS = 3;
const COVER_WIDTH = 100;
const MIN_BOOKS_FOR_TWO_TILTS = 5;

/** Room kept between the decoration and the last book, plus its inset from the shelf edge. */
const DECORATION_CLEARANCE = 24;

/** Spreads out neighbouring hashes, since IDs are often sequential numbers. */
function mixHash(value: string): number {
  let h = hashString(value);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return (h ^ (h >>> 16)) >>> 0;
}

function tiltAngle(hash: number): number {
  const magnitude = 1 + ((hash >>> 1) % 11) / 10;
  return hash & 1 ? magnitude : -magnitude;
}

/**
 * Picks 1 or 2 books in a row to lean by 1 to 2 degrees. The choice depends only on
 * the book keys, so the same row always looks the same.
 */
export function getRowTilts(keys: string[]): Map<string, number> {
  const tilts = new Map<string, number>();
  const ranked = keys
    .map((key, index) => ({ key, index, hash: mixHash(key) }))
    .sort((a, b) => a.hash - b.hash || a.index - b.index);

  const first = ranked[0];
  if (!first) return tilts;
  tilts.set(first.key, tiltAngle(first.hash));

  if (keys.length >= MIN_BOOKS_FOR_TWO_TILTS) {
    const second = ranked.find((entry) => Math.abs(entry.index - first.index) > 1);
    if (second) tilts.set(second.key, tiltAngle(second.hash));
  }

  return tilts;
}

interface LastRowSpace {
  shelfMode: ShelfDisplayMode;
  itemCount: number;
  usableWidth: number;
  itemsPerRow: number;
  coverGap: number;
}

/** Returns a decoration that fits beside the last book, or null when there is no room. */
export function pickShelfDecoration(space: LastRowSpace, seed: string): ShelfDecorationKind | null {
  const { shelfMode, itemCount, usableWidth, itemsPerRow, coverGap } = space;

  const emptySlots = itemsPerRow - itemCount;
  if (emptySlots < MIN_EMPTY_SLOTS) return null;

  const freeWidth =
    shelfMode === 'full-cover'
      ? usableWidth - itemCount * (COVER_WIDTH + coverGap)
      : emptySlots * SPINE_SLOT_WIDTH;

  const fitting = (Object.keys(DECORATION_WIDTHS) as ShelfDecorationKind[]).filter(
    (kind) =>
      DECORATION_WIDTHS[kind] + DECORATION_CLEARANCE <= freeWidth &&
      // On a row with no books, stacked books would look like part of the library.
      !(kind === 'books' && itemCount === 0)
  );
  return fitting.length > 0 ? fitting[mixHash(seed) % fitting.length] : null;
}
