// Client-side card renderer for search results and "שלי". Mirrors BookCard.astro.
export interface Entry {
  slug: string; id: number; url: string; src: string | null;
  title: string; author: string; blurb: string | null;
  cover: string | null; color: string; label: string; minutes: string; draft: boolean;
  nTitle: string; nAuthor: string; nMeta: string; nText: string;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON_PLAY = '<svg class="i-play" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg class="i-pause" width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
const ICON_CHECK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

export function card(e: Entry): string {
  const dur = e.minutes;
  const track = { slug: e.slug, id: e.id, src: e.src, title: e.title, author: e.author, cover: e.cover, color: e.color, label: e.label, url: e.url };
  const play = `<button type="button" class="play-float" data-play="${esc(JSON.stringify(track))}" data-slug="${esc(e.slug)}" aria-label="השמעה: ${esc(e.title)}">${ICON_PLAY}${ICON_PAUSE}</button>`;
  const draft = e.draft ? '<span class="draft-tag">טיוטה</span>' : '';
  const sum = e.blurb ? `<div class="hover-sum" aria-hidden="true"><p>${esc(e.blurb)}</p><span class="min">${esc(dur)}</span></div>` : '';
  return `<article class="card" data-book-id="${e.id}" data-slug="${esc(e.slug)}"${e.draft ? ' data-draft' : ''}>
<div class="cover-box"><a href="${esc(e.url)}" tabindex="-1" aria-hidden="true"><div class="cover" style="--c:${esc(e.color)}"><div class="ph" aria-hidden="true"><b>${esc(e.title)}</b><span>${esc(e.label)}</span></div>${e.cover ? `<img src="${esc(e.cover)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}<div class="badge-done" title="האזנתי">${ICON_CHECK}</div>${sum}</div></a>${draft}<button type="button" class="info-btn" data-peek-open aria-label="תקציר: ${esc(e.title)}">i</button>${play}</div>
<a class="card-link" href="${esc(e.url)}"><h3>${esc(e.title)}</h3><div class="by">${esc(e.author)} · ${esc(dur)}</div></a>
<div class="progress" aria-hidden="true"><i></i></div></article>`;
}

let index: Entry[] | null = null;
let loading: Promise<Entry[]> | null = null;
export const loadIndex = (src: string) =>
  index ? Promise.resolve(index) : (loading ??= fetch(src).then((r) => r.json()).then((d) => (index = d)));
