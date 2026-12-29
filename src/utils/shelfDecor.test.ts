import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRowTilts } from './shelfDecor.ts';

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
