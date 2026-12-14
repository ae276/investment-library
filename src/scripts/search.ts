// Search page (/search/). Loads a small JSON index on first use, ranks matches by
// field (title > author > category/blurb), keeps the query in the URL (?q=).
import { normalize } from './normalize';
import { card, loadIndex, type Entry } from './cards';
import { finalOnly } from './final-filter';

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
  return total + (e.draft ? 0 : 6); // final versions first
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

function bind() {
  // Old links to the home page with ?q= go to the search page
  const home = document.querySelector('[data-home]');
  const q0 = new URL(location.href).searchParams.get('q');
  if (home && q0) {
    location.replace((home as HTMLElement).dataset.searchUrl + '?q=' + encodeURIComponent(q0));
    return;
  }
  const root = document.querySelector<HTMLElement>('[data-search-root]');
  if (!root || root.dataset.bound) return;
  root.dataset.bound = '1';
  const input = root.querySelector<HTMLInputElement>('input[type=search]')!;
  const grid = document.querySelector<HTMLElement>('[data-results-grid]')!;
  const count = document.querySelector<HTMLElement>('[data-results-count]')!;
  const hint = document.querySelector<HTMLElement>('[data-search-hint]');
  const src = root.dataset.index!;

  const run = async () => {
    const q = input.value.trim();
    const u = new URL(location.href);
    q ? u.searchParams.set('q', q) : u.searchParams.delete('q');
    history.replaceState(history.state, '', u);
    if (hint) hint.hidden = Boolean(q);
    if (!q) {
      grid.innerHTML = '';
      count.textContent = '';
      return;
    }
    const only = finalOnly();
    const hits = search(await loadIndex(src), q).filter((e) => !only || !e.draft);
    if (input.value.trim() !== q) return; // a newer keystroke is in flight
    count.textContent = hits.length ? `${hits.length} תוצאות` : (only ? 'לא נמצאו ספרים בגרסה סופית. אפשר לבטל את הסינון.' : 'לא נמצאו ספרים. נסו שם מחבר, נושא או שם הספר באנגלית.');
    grid.innerHTML = hits.slice(0, 120).map(card).join('');
    document.dispatchEvent(new CustomEvent('library:state'));
  };

  (window as any).__searchRun = run; // re-run when the final-only filter is toggled
  let timer: number | undefined;
  input.addEventListener('input', () => {
    clearTimeout(timer);
    timer = window.setTimeout(run, 120);
  });
  loadIndex(src); // warm the index
  if (q0) input.value = q0;
  if (input.value) run();
  input.focus();
}

document.addEventListener('astro:page-load', bind);
document.addEventListener('final-filter:change', () => (window as any).__searchRun?.());
