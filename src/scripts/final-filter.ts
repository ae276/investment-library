// "רק גרסה סופית": hides draft cards inside every [data-final-scope]. The choice is kept in this
// browser. CSS hides the cards (html[data-final-only]); this script keeps the buttons, counts,
// empty shelves and empty messages in step. The attribute is applied before first paint by the
// inline script in Base.astro.
const KEY = 'il_final_only';

export const finalOnly = () => {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

export function refreshFinal() {
  const on = finalOnly();
  document.documentElement.toggleAttribute('data-final-only', on);
  document.querySelectorAll('[data-final-filter]').forEach((b) => b.setAttribute('aria-pressed', String(on)));
  document.querySelectorAll<HTMLElement>('[data-final-scope]').forEach((scope) => {
    const shown = (root: ParentNode) => root.querySelectorAll(on ? '.card:not([data-draft])' : '.card').length;
    scope.querySelectorAll<HTMLElement>('.shelf').forEach((s) => {
      if (s.querySelector('.card')) s.classList.toggle('final-hidden', on && shown(s) === 0);
    });
    scope.querySelectorAll<HTMLElement>('[data-final-empty]').forEach((m) => (m.hidden = !(on && shown(scope) === 0)));
  });
  document.querySelectorAll<HTMLElement>('[data-final-count]').forEach((c) => {
    c.textContent = on ? c.dataset.final! : c.dataset.all!;
  });
}

document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-final-filter]')) return;
  try { localStorage.setItem(KEY, finalOnly() ? '0' : '1'); } catch {}
  refreshFinal();
  document.dispatchEvent(new CustomEvent('final-filter:change'));
});
document.addEventListener('astro:page-load', refreshFinal);
document.addEventListener('library:state', refreshFinal);
