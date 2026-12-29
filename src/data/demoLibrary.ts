import type { Book, BookStatus } from '../types/book.ts';

// Sample titles use their own ID prefix, so edits to them are never sent to AniList.
const DEMO_ID_PREFIX = 'demo-';
const COVER_BASE_URL = 'https://s4.anilist.co/file/anilistcdn/media/manga/cover/medium/';

interface DemoEntry {
  mediaId: number;
  title: string;
  author: string;
  genres: [string, string];
  status: BookStatus;
  cover: string;
  spineColor?: string;
  releaseDate: string;
  description: string;
  totalVolumes?: number;
  owned: number[];
  /** Number of volumes read, counted from volume 1. */
  read: number;
  chapter?: number;
}

function range(from: number, to: number): number[] {
  return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
}

// Ordered from most to least recently updated.
const DEMO_ENTRIES: DemoEntry[] = [
  {
    mediaId: 118586,
    title: 'Frieren: Beyond Journey’s End',
    author: 'Kanehito Yamada',
    genres: ['Adventure', 'Fantasy'],
    status: 'reading',
    cover: 'bx118586-CXKgWikBFQgS.jpg',
    spineColor: '#e4ae5d',
    releaseDate: 'Apr 28, 2020',
    description:
      'Long after her party defeated the Demon King, an elven mage sets out to understand the human companions she outlived.',
    owned: range(1, 8),
    read: 5,
    chapter: 47,
  },
  {
    mediaId: 105778,
    title: 'Chainsaw Man',
    author: 'Tatsuki Fujimoto',
    genres: ['Action', 'Horror'],
    status: 'reading',
    cover: 'bx105778-euxXZEIfDY2u.png',
    spineColor: '#f1c90d',
    releaseDate: 'Dec 3, 2018',
    description:
      'Denji, a broke devil hunter, merges with his chainsaw devil Pochita and is recruited by Public Safety.',
    totalVolumes: 24,
    owned: range(1, 6),
    read: 4,
    chapter: 34,
  },
  {
    mediaId: 30002,
    title: 'Berserk',
    author: 'Kentarou Miura',
    genres: ['Action', 'Fantasy'],
    status: 'reading',
    cover: 'bx30002-Cul4OeN7bYtn.jpg',
    spineColor: '#d6861a',
    releaseDate: 'Aug 25, 1989',
    description:
      'Guts, a lone mercenary branded for death, hunts the demonic apostles behind the betrayal that ruined his life.',
    // Gap in the collection, to show owned volumes tracked individually
    owned: [...range(1, 5), 7, 8],
    read: 3,
  },
  {
    mediaId: 30021,
    title: 'Death Note',
    author: 'Tsugumi Ooba',
    genres: ['Mystery', 'Psychological'],
    status: 'finished',
    cover: 'bx30021-FE6kmrfpuKyb.jpg',
    spineColor: '#f1e4ae',
    releaseDate: 'Dec 1, 2003',
    description:
      'A gifted student finds a notebook that kills anyone whose name is written in it, and a detective sets out to stop him.',
    totalVolumes: 12,
    owned: range(1, 12),
    read: 12,
    chapter: 108,
  },
  {
    mediaId: 30664,
    title: 'Akira',
    author: 'Katsuhiro Ootomo',
    genres: ['Action', 'Sci-Fi'],
    status: 'finished',
    cover: 'bx30664-JJq9tosQvlpW.jpg',
    spineColor: '#e45043',
    releaseDate: 'Dec 20, 1982',
    description:
      'In Neo-Tokyo, a biker gang is pulled into a secret military project when one of its members awakens psychic powers.',
    totalVolumes: 6,
    owned: range(1, 6),
    read: 6,
    chapter: 120,
  },
  {
    mediaId: 108556,
    title: 'SPY x FAMILY',
    author: 'Tatsuya Endou',
    genres: ['Comedy', 'Slice of Life'],
    status: 'reading',
    cover: 'bx108556-NHjkz0BNJhLx.jpg',
    spineColor: '#e4505d',
    releaseDate: 'Mar 25, 2019',
    description:
      'A spy builds a fake family for a mission, unaware that his wife is an assassin and his daughter reads minds.',
    owned: range(1, 4),
    read: 2,
    chapter: 11,
  },
  {
    mediaId: 30642,
    title: 'Vinland Saga',
    author: 'Makoto Yukimura',
    genres: ['Action', 'Drama'],
    status: 'on-hold',
    cover: 'bx30642-0mjRDkf4THpo.jpg',
    spineColor: '#f16b43',
    releaseDate: 'Apr 27, 2005',
    description:
      'Thorfinn grows up among the Vikings who killed his father, living only for the chance to take revenge.',
    totalVolumes: 29,
    owned: range(1, 5),
    read: 3,
  },
  {
    mediaId: 30656,
    title: 'Vagabond',
    author: 'Takehiko Inoue',
    genres: ['Action', 'Drama'],
    status: 'on-hold',
    cover: 'bx30656-9mW113O7rDnA.png',
    releaseDate: 'Sep 3, 1998',
    description:
      'A fictionalized life of Miyamoto Musashi, following his path from violent outcast to master swordsman.',
    owned: range(1, 3),
    read: 1,
  },
  {
    mediaId: 132029,
    title: 'Dandadan',
    author: 'Yukinobu Tatsu',
    genres: ['Comedy', 'Supernatural'],
    status: 'want-to-read',
    cover: 'bx132029-prGF4gePdSKv.jpg',
    spineColor: '#f1d60d',
    releaseDate: 'Apr 6, 2021',
    description:
      'A ghost believer and an alien believer set out to prove each other wrong and discover that both are real.',
    owned: [1, 2],
    read: 0,
  },
  {
    mediaId: 30001,
    title: 'Monster',
    author: 'Naoki Urasawa',
    genres: ['Mystery', 'Thriller'],
    status: 'want-to-read',
    cover: 'bx30001-Knby7l1jevE7.jpg',
    spineColor: '#50a1e4',
    releaseDate: 'Dec 5, 1994',
    description:
      'A surgeon saves a young boy, then learns years later that his patient has become a serial killer.',
    totalVolumes: 18,
    owned: [1],
    read: 0,
  },
];

export function createDemoBooks(now: number = Date.now()): Book[] {
  return DEMO_ENTRIES.map((entry, index) => {
    const timestamp = new Date(now - index * 24 * 60 * 60 * 1000).toISOString();
    return {
      id: `${DEMO_ID_PREFIX}${entry.mediaId}`,
      title: entry.title,
      author: entry.author,
      category: ['Manga', ...entry.genres],
      status: entry.status,
      coverUrl: `${COVER_BASE_URL}${entry.cover}`,
      spineColor: entry.spineColor,
      releaseDate: entry.releaseDate,
      description: entry.description,
      totalVolumes: entry.totalVolumes,
      volume: entry.read || undefined,
      readVolumes: range(1, entry.read),
      ownedVolumes: [...entry.owned],
      volumesOwned: entry.owned.length,
      chapter: entry.chapter,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });
}

export function isDemoBook(book: Book): boolean {
  return book.id.startsWith(DEMO_ID_PREFIX);
}

export function removeDemoBooks(books: Book[]): Book[] {
  return books.filter((book) => !isDemoBook(book));
}

/** The ID a book has in AniList search results, so samples are recognized as already on the shelf. */
export function getCatalogueId(book: Book): string {
  return isDemoBook(book) ? `anilist-${book.id.slice(DEMO_ID_PREFIX.length)}` : book.id;
}

/** Adds the sample titles, skipping any the user already has. */
export function addDemoBooks(books: Book[]): Book[] {
  const existingIds = new Set(books.map(getCatalogueId));
  return [...books, ...createDemoBooks().filter((b) => !existingIds.has(getCatalogueId(b)))];
}
