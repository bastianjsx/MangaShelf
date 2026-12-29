import { hashString } from './spineUtils.ts';

const MIN_BOOKS_FOR_TWO_TILTS = 5;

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
