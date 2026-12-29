import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DECORATION_WIDTHS, getRowTilts, pickShelfDecoration } from './shelfDecor.ts';

const keysOf = (n: number, offset = 0) =>
  Array.from({ length: n }, (_, i) => `anilist-${30000 + offset + i}`);

describe('getRowTilts', () => {
  it('tilts 1 or 2 books per row by 1 to 2 degrees', () => {
    for (let size = 1; size <= 30; size++) {
      for (let offset = 0; offset < 40; offset++) {
        const tilts = getRowTilts(keysOf(size, offset));
        assert.ok(tilts.size >= 1 && tilts.size <= 2);
        for (const angle of tilts.values()) {
          assert.ok(Math.abs(angle) >= 1 && Math.abs(angle) <= 2);
        }
      }
    }
  });

  it('is stable for the same books and handles an empty row', () => {
    assert.deepEqual([...getRowTilts(keysOf(9))], [...getRowTilts(keysOf(9))]);
    assert.equal(getRowTilts([]).size, 0);
  });

  it('never tilts two neighbouring books', () => {
    for (let offset = 0; offset < 100; offset++) {
      const keys = keysOf(9, offset);
      const [a, b] = [...getRowTilts(keys).keys()].map((k) => keys.indexOf(k));
      assert.ok(Math.abs(a - b) > 1);
    }
  });
});

describe('pickShelfDecoration', () => {
  const covers = { shelfMode: 'full-cover' as const, usableWidth: 1180, itemsPerRow: 10, coverGap: 20 };
  const spines = { ...covers, shelfMode: 'full-spine' as const, itemsPerRow: 32 };

  it('needs at least 3 empty cover spaces', () => {
    assert.equal(pickShelfDecoration({ ...covers, itemCount: 10 }, 'a'), null);
    assert.equal(pickShelfDecoration({ ...covers, itemCount: 8 }, 'a'), null);
    assert.ok(pickShelfDecoration({ ...covers, itemCount: 7 }, 'a'));
    assert.ok(pickShelfDecoration({ ...covers, itemCount: 0 }, 'a'));
  });

  it('only picks decorations that fit beside the last spine', () => {
    for (let itemCount = 0; itemCount <= 32; itemCount++) {
      const free = (32 - itemCount) * 36;
      for (const seed of keysOf(20)) {
        const kind = pickShelfDecoration({ ...spines, itemCount }, seed);
        if (free < 108) assert.equal(kind, null);
        else assert.ok(kind && DECORATION_WIDTHS[kind] < free);
      }
    }
  });

  it('never shows stacked books on a row without books', () => {
    for (const space of [covers, spines]) {
      for (const seed of keysOf(60)) {
        const kind = pickShelfDecoration({ ...space, itemCount: 0 }, seed);
        assert.ok(kind === 'cat' || kind === 'mug');
      }
    }
  });

  it('can pick every decoration and is stable per seed', () => {
    const kinds = new Set(keysOf(40).map((s) => pickShelfDecoration({ ...covers, itemCount: 2 }, s)));
    assert.deepEqual([...kinds].sort(), ['books', 'cat', 'mug']);
  });
});
