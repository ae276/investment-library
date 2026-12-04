import type { APIRoute } from 'astro';
import { allBooks, allCategories, bookAudio, bookCover, bookUrl, coverColor, coverLabel, minutesLabel, stats } from '../lib/books';
import { normalize } from '../scripts/normalize';

export const GET: APIRoute = async () => {
  const [books, cats] = await Promise.all([allBooks(), allCategories()]);
  const catName = new Map(cats.map((c) => [c.id, c.data.name]));
  const entries = books.map((b) => {
    const d = b.data;
    const s = stats(b);
    return {
      slug: b.id, id: d.id, url: bookUrl(b), src: bookAudio(b) ?? null,
      title: d.title_he, author: d.author_he,
      cover: bookCover(b) ?? null, color: coverColor(b, cats), label: coverLabel(b),
      minutes: minutesLabel(s.listenMin, s.listenExact), recorded: d.status === 'recorded',
      blurb: d.blurb ?? null,
      nTitle: normalize(`${d.title_he} ${d.title}`),
      nAuthor: normalize(`${d.author_he} ${d.author}`),
      nMeta: normalize(`${catName.get(d.category.id)} ${d.tags.join(' ')} ${d.note ?? ''}`),
      nText: normalize(d.blurb ?? ''),
    };
  });
  return new Response(JSON.stringify(entries), { headers: { 'Content-Type': 'application/json' } });
};
