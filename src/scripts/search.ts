// Home-page search. Loads a small JSON index on first use, ranks matches by
// field (title > author > category/blurb), keeps the query in the URL (?q=).
import { normalize } from './normalize';

export interface Entry {
  slug: string; id: number; url: string; src: string | null;
  title: string; author: string;
  cover: string | null; color: string; label: string; minutes: string; recorded: boolean; blurb: string | null;
  nTitle: string; nAuthor: string; nMeta: string; nText: string;
}

let index: Entry[] | null = null;
let loading: Promise<Entry[]> | null = null;
const load = (src: string) =>
  index ? Promise.resolve(index) : (loading ??= fetch(src).then((r) => r.json()).then((d) => (index = d)));

function score(e: Entry, tokens: string[]): number {
  let total = 0;
  for (const tok of tokens) {
    // Word start, allowing Hebrew prefix letters (בנדלן, והשקעות, מגרהם)
    const re = new RegExp(`(^| )[והבכלמש]{0,2}${tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`);
    const word = (f: string) => re.test(f);
    let s = 0;
    if (e.nTitle.includes(tok)) s += word(e.nTitle) ? 12 : 4;
    if (e.nAuthor.includes(tok)) s += word(e.nAuthor) ? 8 : 3;
    if (!s && e.nMeta.includes(tok)) s = 3;
    if (!s && e.nText.includes(tok)) s = 1;
    if (!s) return 0; // every word must match somewhere
    total += s;
  }
  return total + (e.recorded ? 6 : 0);
}

export function search(entries: Entry[], q: string): Entry[] {
  const tokens = normalize(q).split(' ').filter(Boolean);
  if (!tokens.length) return [];
  return entries
    .map((e) => [e, score(e, tokens)] as const)
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || a[0].id - b[0].id)
    .map(([e]) => e);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const ICON_PLAY = '<svg class="i-play" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';
const ICON_PAUSE = '<svg class="i-pause" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>';
const ICON_CHECK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

// Mirrors BookCard.astro
function card(e: Entry): string {
  const track = { slug: e.slug, id: e.id, src: e.src, title: e.title, author: e.author, cover: e.cover, color: e.color, label: e.label, url: e.url };
  const foot = e.recorded
    ? `<span class="dur">${esc(e.minutes)}</span><button type="button" class="play-sm" data-play="${esc(JSON.stringify(track))}" data-slug="${esc(e.slug)}" aria-label="השמעה: ${esc(e.title)}">${ICON_PLAY}${ICON_PAUSE}</button>`
    : '<span class="tag">בהפקה</span>';
  return `<article class="card" data-book-id="${e.id}" data-slug="${esc(e.slug)}">
<a class="card-link" href="${esc(e.url)}"><div class="cover" style="--c:${esc(e.color)}"><div class="ph" aria-hidden="true"><b>${esc(e.title)}</b><span>${esc(e.label)}</span></div>${e.cover ? `<img src="${esc(e.cover)}" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}<div class="badge-done" title="האזנתי">${ICON_CHECK}</div>${e.blurb ? `<div class="hover-sum" aria-hidden="true"><span class="lbl">בקצרה</span><p>${esc(e.blurb)}</p><span class="min">${esc(e.recorded ? e.minutes + ' האזנה' : 'בהפקה')}</span></div>` : ''}</div>
<h3>${esc(e.title)}</h3><div class="by">${esc(e.author)}</div></a>
<div class="progress" aria-hidden="true"><i></i></div><div class="foot">${foot}</div></article>`;
}

function bind() {
  const root = document.querySelector<HTMLElement>('[data-search-root]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';
  const input = root.querySelector<HTMLInputElement>('input[type=search]')!;
  const results = document.querySelector<HTMLElement>('[data-results]')!;
  const grid = results.querySelector<HTMLElement>('[data-results-grid]')!;
  const count = results.querySelector<HTMLElement>('[data-results-count]')!;
  const shelves = document.querySelector<HTMLElement>('[data-shelves]')!;
  const src = root.dataset.index!;

  const run = async () => {
    const q = input.value.trim();
    const u = new URL(location.href);
    q ? u.searchParams.set('q', q) : u.searchParams.delete('q');
    history.replaceState(history.state, '', u);
    if (!q) {
      results.hidden = true;
      shelves.hidden = false;
      return;
    }
    const hits = search(await load(src), q);
    if (input.value.trim() !== q) return; // a newer keystroke is in flight
    shelves.hidden = true;
    results.hidden = false;
    count.textContent = hits.length ? `${hits.length} תוצאות` : 'לא נמצאו ספרים. נסו שם מחבר, נושא או שם הספר באנגלית.';
    grid.innerHTML = hits.slice(0, 120).map(card).join('');
    document.dispatchEvent(new CustomEvent('library:state'));
  };

  let timer: number | undefined;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
  input.addEventListener('focus', () => load(src), { once: true }); // warm the index
  const initial = new URL(location.href).searchParams.get('q');
  if (initial) {
    input.value = initial;
    run();
  }
}

document.addEventListener('astro:page-load', bind);
