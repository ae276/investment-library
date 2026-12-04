// Theme toggle. The initial theme is applied by an inline script in <head>
// (before first paint); this only handles the button.
const KEY = 'il_theme';
document.addEventListener('click', (e) => {
  if (!(e.target as HTMLElement).closest('[data-theme-toggle]')) return;
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try { localStorage.setItem(KEY, next); } catch {}
});
