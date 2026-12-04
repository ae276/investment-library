// Arrow buttons on the horizontal shelves (desktop). In RTL, "next" moves toward the left.
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-shelf-prev],[data-shelf-next]');
  if (!btn) return;
  const row = btn.closest('[data-shelf]')?.querySelector<HTMLElement>('[data-shelf-row]');
  if (!row) return;
  const step = row.clientWidth * 0.8;
  const dir = btn.hasAttribute('data-shelf-next') ? -1 : 1;
  row.scrollBy({ left: dir * step, behavior: 'smooth' });
});
