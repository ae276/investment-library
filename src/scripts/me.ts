// "שלי": books in progress and books listened to, from this browser's storage.
import { card, loadIndex } from './cards';
import { listened, progress } from './store';

async function render() {
  const root = document.querySelector<HTMLElement>('[data-me]');
  if (!root) return;
  const index = await loadIndex(root.dataset.index!);
  const bySlug = new Map(index.map((e) => [e.slug, e]));
  const byId = new Map(index.map((e) => [e.id, e]));
  const done = listened.all();
  const inProgress = Object.values(progress.all())
    .filter((p) => p.t > 20 && p.d && p.t / p.d < 0.95 && !done.has(p.track.id))
    .sort((a, b) => b.at - a.at)
    .map((p) => bySlug.get(p.track.slug))
    .filter(Boolean);
  const finished = [...done].map((id) => byId.get(id)).filter(Boolean);
  const fill = (sel: string, list: typeof index) => {
    const sec = root.querySelector<HTMLElement>(sel)!;
    sec.querySelector<HTMLElement>('[data-list]')!.innerHTML = list.map(card).join('');
    sec.querySelector<HTMLElement>('[data-empty]')!.hidden = list.length > 0;
    const c = sec.querySelector<HTMLElement>('[data-count]');
    if (c) c.textContent = list.length ? `${list.length} ספרים` : '';
  };
  fill('[data-me-progress]', inProgress as typeof index);
  fill('[data-me-done]', finished as typeof index);
  document.dispatchEvent(new CustomEvent('library:state'));
}

document.addEventListener('astro:page-load', render);
