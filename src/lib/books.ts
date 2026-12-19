import { existsSync, readFileSync } from 'node:fs';
import { getCollection, type CollectionEntry } from 'astro:content';
import { SITE, audioUrl, coverUrl } from '../../site.config.mjs';

export type Book = CollectionEntry<'books'>;
export type Category = CollectionEntry<'categories'>;

/** Prefix a site-relative path with the deploy base. */
export const url = (path = '') => `${SITE.base}/${path.replace(/^\//, '')}`;
export const bookUrl = (b: Book) => url(`books/${b.id}/`);
export const categoryUrl = (id: string) => url(`category/${id}/`);

const wordCount = (md = '') =>
  md
    .replace(/<div[^>]*>[\s\S]*?<\/div>/g, ' ') // sources list
    .replace(/^#+ .*$/gm, ' ')
    .replace(/<[^>]+>/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

export function stats(b: Book) {
  const words = wordCount(b.body);
  const listenMin = b.data.audio?.duration
    ? Math.round(b.data.audio.duration / 60)
    : Math.round(words / SITE.wordsPerMinuteListening);
  return {
    words,
    listenMin,
    listenExact: Boolean(b.data.audio?.duration),
    readMin: Math.max(1, Math.round(words / SITE.wordsPerMinuteReading)),
  };
}

export const minutesLabel = (m: number, exact = true) => `${exact ? '' : 'כ-'}${m} דק׳`;

export const bookAudio = (b: Book) => (b.data.audio ? audioUrl(b.data.audio.file) : undefined);
// `cover` is a file name on R2, or a full https:// URL for covers found elsewhere (e.g. Open Library).
// External covers are downloaded at build time (scripts/fetch-covers.mjs) and served from the site;
// if that download failed, the remote URL is used as a fallback.
export const bookCover = (b: Book) => {
  const c = b.data.cover;
  if (!c) return undefined;
  if (!/^https:\/\//.test(c)) return coverUrl(c);
  return existsSync(`public/covers/${b.id}.jpg`) ? url(`covers/${b.id}.jpg`) : c;
};

/** A book is shown on the site only if it has a summary. Books without one stay in content/books (the work list), hidden. */
export const hasSummary = (b: Book) => b.data.status === 'recorded' && wordCount(b.body) > 0;

/** Final = passed quality control AND re-recorded afterwards. Every other book with a summary is a draft. */
export const isFinal = (b: Book) =>
  (b.data.qa_status === 'approved' || b.data.qa_status === 'approved-after-fixes') && Boolean(b.data.rerecorded);
export const isDraft = (b: Book) => hasSummary(b) && !isFinal(b);

/**
 * Inside a shelf (home shelves, "more on this topic", a category page) books go from the highest importance score to the lowest.
 * The order is `order` in qa/priority.json (see qa/priority.md); a book missing from it comes last, by id.
 * It only orders the books within one shelf; it never reorders the shelves themselves.
 */
let priorityRank: Map<string, number> | undefined;
export function byPriority(books: Book[]): Book[] {
  if (!priorityRank) {
    const file = 'qa/priority.json';
    const order: string[] = existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')).order ?? []) : [];
    priorityRank = new Map(order.map((slug, i) => [slug, i]));
  }
  const rank = (b: Book) => priorityRank!.get(b.id) ?? Number.MAX_SAFE_INTEGER;
  return [...books].sort((a, b) => rank(a) - rank(b) || a.data.id - b.data.id);
}

/** Books to show on the site, in catalog order (category order, then id). Books without a summary are left out. */
export async function allBooks() {
  const [all, cats] = await Promise.all([getCollection('books'), getCollection('categories')]);
  const books = all.filter(hasSummary);
  const order = new Map(cats.map((c, i) => [c.id, i]));
  return books.sort(
    (a, b) => order.get(a.data.category.id)! - order.get(b.data.category.id)! || a.data.id - b.data.id,
  );
}

export async function allCategories() {
  return getCollection('categories');
}

/** Recently added books, newest first. */
export function recent(books: Book[], n = 12) {
  return books
    .filter((b) => b.data.status === 'recorded')
    .sort((a, b) => (b.data.added?.getTime() ?? 0) - (a.data.added?.getTime() ?? 0) || b.data.id - a.data.id)
    .slice(0, n);
}

/** Books related to `book`: same category, recorded first, nearest ids. */
export function related(book: Book, books: Book[], n = 4) {
  return books
    .filter((b) => b.id !== book.id && b.data.category.id === book.data.category.id)
    .sort(
      (a, b) =>
        Number(b.data.status === 'recorded') - Number(a.data.status === 'recorded') ||
        Math.abs(a.data.id - book.data.id) - Math.abs(b.data.id - book.data.id),
    )
    .slice(0, n);
}

/** Next recorded book in the same category, wrapping around. */
export function nextInCategory(book: Book, books: Book[]) {
  const list = books.filter((b) => b.data.category.id === book.data.category.id && b.data.status === 'recorded');
  if (list.length < 2) return undefined;
  const i = list.findIndex((b) => b.id === book.id);
  return list[(i + 1) % list.length];
}

/** Deterministic placeholder cover colour, by category. */
const PALETTE = ['#3B4A3F', '#5A3A2A', '#2D3B52', '#6B5B3E', '#4A3550', '#2F4B4B', '#5B3B3F', '#3E4656'];
export const coverColor = (b: Book, cats: Category[]) =>
  PALETTE[(Math.max(0, cats.findIndex((c) => c.id === b.data.category.id)) * 3 + b.data.id) % PALETTE.length];

/** Short Latin label for placeholder covers: the first author's surname. */
export const coverLabel = (b: Book) => {
  const first = b.data.author.split(/,|&| and | with |\(/)[0].trim();
  return (first.split(' ').pop() || '').toUpperCase();
};
