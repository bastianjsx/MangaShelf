import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { addDemoBooks, createDemoBooks, getCatalogueId, removeDemoBooks } from './demoLibrary.ts';
import { parseStoredBooks, serializeBooks } from '../utils/storageValidation.ts';
import type { Book } from '../types/book.ts';

const userBook: Book = {
  id: 'anilist-30002',
  title: 'Berserk',
  author: 'Kentarou Miura',
  category: ['Manga'],
  coverUrl: '',
};

describe('demoLibrary', () => {
  it('has unique titles covering every reading status', () => {
    const books = createDemoBooks();
    assert.strictEqual(new Set(books.map((b) => b.id)).size, books.length);
    assert.deepStrictEqual(
      new Set(books.map((b) => b.status)),
      new Set(['reading', 'finished', 'want-to-read', 'on-hold'])
    );
  });

  it('never uses AniList IDs, so samples cannot be synced to an account', () => {
    assert.ok(createDemoBooks().every((b) => !b.id.startsWith('anilist-')));
  });

  it('survives a storage round trip', () => {
    const books = createDemoBooks();
    const restored = parseStoredBooks(serializeBooks(books));
    assert.deepStrictEqual(restored, JSON.parse(JSON.stringify(books)));
  });

  it('removes only sample titles', () => {
    assert.deepStrictEqual(removeDemoBooks([userBook, ...createDemoBooks()]), [userBook]);
  });

  it('skips samples the user already has', () => {
    const books = addDemoBooks([userBook]);
    assert.strictEqual(books.length, createDemoBooks().length);
    assert.strictEqual(books.filter((b) => getCatalogueId(b) === userBook.id).length, 1);
    assert.strictEqual(addDemoBooks(books).length, books.length);
  });
});
