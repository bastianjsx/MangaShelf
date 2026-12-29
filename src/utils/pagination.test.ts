import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getPageLinks } from './pagination.ts';

describe('getPageLinks', () => {
  it('shows every page of a short list', () => {
    assert.deepEqual(getPageLinks(1, 1, 1), [1]);
    assert.deepEqual(getPageLinks(4, 7, 1), [1, 2, 3, 4, 5, 6, 7]);
  });

  it('shortens a long list around the current page', () => {
    assert.deepEqual(getPageLinks(1, 157, 1), [1, 2, 3, 4, 5, 'gap-end', 157]);
    assert.deepEqual(getPageLinks(80, 157, 1), [1, 'gap-start', 79, 80, 81, 'gap-end', 157]);
    assert.deepEqual(getPageLinks(80, 157, 2), [1, 'gap-start', 78, 79, 80, 81, 82, 'gap-end', 157]);
    assert.deepEqual(getPageLinks(157, 157, 1), [1, 'gap-start', 153, 154, 155, 156, 157]);
  });

  it('always shows the same number of links, including the current page and its neighbours', () => {
    for (const reach of [1, 2]) {
      for (let page = 1; page <= 20; page++) {
        const links = getPageLinks(page, 20, reach);
        assert.equal(links.length, 2 * reach + 5);
        for (let near = page - reach; near <= page + reach; near++) {
          if (near >= 1 && near <= 20) assert.ok(links.includes(near));
        }
      }
    }
  });
});
