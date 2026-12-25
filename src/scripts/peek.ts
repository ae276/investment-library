// Touch preview of a book's summary. Phones have no hover, so the summary that desktop shows over
// the cover on hover opens as a bottom sheet instead: tap the "i" on a cover, or long-press a card.
// The text is read from the card itself (h3, .by, .hover-sum p), so search and "שלי" cards work too.
const LONG_PRESS_MS = 450;
const MOVE_TOLERANCE = 8;
const CLOSE_DRAG = 90;

let card: HTMLElement | null = null;
let opener: HTMLElement | null = null;
let timer: number | undefined;
let start: { x: number; y: number } | null = null;
let swallowClick = false;

const sheet = () => document.querySelector<HTMLElement>('[data-peek]');
const part = (s: HTMLElement, name: string) => s.querySelector<HTMLElement>(`[data-peek-${name}]`)!;

function open(from: HTMLElement, trigger?: HTMLElement) {
  const s = sheet();
  if (!s) return;
  const q = (sel: string) => from.querySelector<HTMLElement>(sel);
  const blurb = q('.hover-sum p')?.textContent?.trim() ?? '';
  card = from;
  opener = trigger ?? null;
  part(s, 'title').textContent = q('h3')?.textContent ?? '';
  part(s, 'by').textContent = q('.by')?.textContent ?? '';
  part(s, 'blurb').textContent = blurb;
  part(s, 'blurb').hidden = !blurb;
  part(s, 'draft').hidden = !from.hasAttribute('data-draft');
  (part(s, 'link') as HTMLAnchorElement).href = q('.card-link')?.getAttribute('href') ?? '#';
  const play = q('.play-float');
  part(s, 'play').hidden = !play;
  part(s, 'play').textContent = play?.classList.contains('is-playing') ? 'השהיה' : 'האזנה';
  s.hidden = false;
  document.documentElement.classList.add('peek-open');
  requestAnimationFrame(() => s.classList.add('open'));
  part(s, 'link').focus({ preventScroll: true });
}

function close(restoreFocus = true) {
  const s = sheet();
  document.documentElement.classList.remove('peek-open');
  if (!s || s.hidden) return;
  s.classList.remove('open');
  (s.querySelector('.peek-panel') as HTMLElement).style.transform = '';
  s.hidden = true;
  if (restoreFocus) opener?.focus({ preventScroll: true });
  card = null;
  opener = null;
}

function cancelPress() {
  window.clearTimeout(timer);
  timer = undefined;
  start = null;
}

document.addEventListener('click', (e) => {
  const t = e.target as HTMLElement;
  if (swallowClick) {
    // The finger that opened the sheet by long-press must not also follow the card link
    swallowClick = false;
    e.preventDefault();
    e.stopPropagation();
    return;
  }
  const btn = t.closest<HTMLElement>('[data-peek-open]');
  if (btn) {
    e.preventDefault();
    const c = btn.closest<HTMLElement>('.card');
    if (c) open(c, btn);
    return;
  }
  if (t.closest('[data-peek-close]')) return close();
  if (t.closest('[data-peek-play]') && card) {
    card.querySelector<HTMLElement>('.play-float')?.click();
    close(false);
    return;
  }
  if (t.closest('[data-peek-link]')) close(false);
}, true);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sheet() && !sheet()!.hidden) close();
});

// Long press on a card (touch only)
document.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'touch') return;
  const c = (e.target as HTMLElement).closest<HTMLElement>('.card');
  if (!c || (e.target as HTMLElement).closest('button')) return;
  cancelPress();
  start = { x: e.clientX, y: e.clientY };
  timer = window.setTimeout(() => {
    timer = undefined;
    swallowClick = true;
    window.setTimeout(() => (swallowClick = false), 1200);
    navigator.vibrate?.(12);
    open(c);
  }, LONG_PRESS_MS);
});
document.addEventListener('pointermove', (e) => {
  if (start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > MOVE_TOLERANCE) cancelPress();
});
['pointerup', 'pointercancel'].forEach((n) => document.addEventListener(n, cancelPress));
// No browser menu (save image / open link) on a long press over a card
document.addEventListener('contextmenu', (e) => {
  if ((e.target as HTMLElement).closest('.card') && matchMedia('(hover: none)').matches) e.preventDefault();
});

// Drag the sheet down to close it
let drag: { y: number; dy: number } | null = null;
document.addEventListener('touchstart', (e) => {
  const panel = (e.target as HTMLElement).closest<HTMLElement>('.peek-panel');
  if (panel && panel.scrollTop <= 0) drag = { y: e.touches[0].clientY, dy: 0 };
}, { passive: true });
document.addEventListener('touchmove', (e) => {
  if (!drag) return;
  drag.dy = Math.max(0, e.touches[0].clientY - drag.y);
  const panel = document.querySelector<HTMLElement>('.peek-panel');
  if (panel) panel.style.transform = `translateY(${drag.dy}px)`;
}, { passive: true });
document.addEventListener('touchend', () => {
  if (!drag) return;
  const far = drag.dy > CLOSE_DRAG;
  drag = null;
  if (far) close();
  else {
    const panel = document.querySelector<HTMLElement>('.peek-panel');
    if (panel) panel.style.transform = '';
  }
});

// Leaving the page (view transitions) never leaves the sheet or the scroll lock behind
document.addEventListener('astro:before-swap', () => close(false));
document.addEventListener('astro:page-load', () => document.documentElement.classList.remove('peek-open'));
