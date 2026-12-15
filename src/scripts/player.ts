// The persistent player. This module runs once per visit; the player element
// is kept across page navigations, so playback never stops when moving pages.
import { fmt, last, listened, minutesLeft, progress, hero, speed, type Track } from './store';

const SPEEDS = [1, 1.25, 1.5, 1.75, 2, 0.75];
const DONE_AT = 0.95;
const BACK = 15;
const FWD = 30;

const root = document.getElementById('player') as HTMLDivElement;
const audio = root.querySelector('audio') as HTMLAudioElement;
const $ = <T extends Element>(sel: string) => root.querySelector(sel) as T;
const seek = $<HTMLInputElement>('[data-seek]');
const fill = $<HTMLSpanElement>('[data-fill]');
const timeEl = $<HTMLSpanElement>('[data-time]');
const titleLink = $<HTMLAnchorElement>('[data-title-link]');
const coverLink = $<HTMLAnchorElement>('[data-cover-link]');
const coverEl = $<HTMLDivElement>('[data-cover]');
const speedBtn = $<HTMLButtonElement>('[data-speed]');
const toggleBtn = $<HTMLButtonElement>('[data-toggle]');

let current: Track | null = null;
let seeking = false;
let lastSave = 0;

// ---------- loading ----------
function show() {
  root.hidden = false;
  document.documentElement.classList.add('has-player');
}

function renderCover(t: Track) {
  coverEl.style.setProperty('--c', t.color);
  coverEl.innerHTML = t.cover ? `<img src="${t.cover}" alt="" onerror="this.remove()">` : '';
}

function load(t: Track, opts: { autoplay: boolean }) {
  if (current?.slug === t.slug) {
    if (opts.autoplay) audio.play().catch(() => {});
    return;
  }
  saveNow();
  current = t;
  last.set(t);
  audio.preload = opts.autoplay ? 'metadata' : 'none';
  audio.src = t.src;
  const saved = progress.get(t.slug);
  const resumeAt = saved && saved.d && saved.t / saved.d < DONE_AT ? saved.t : 0;
  const applyStart = () => {
    if (resumeAt) audio.currentTime = resumeAt;
    audio.playbackRate = speed.get();
  };
  audio.addEventListener('loadedmetadata', applyStart, { once: true });
  titleLink.textContent = t.title;
  titleLink.href = t.url;
  coverLink.href = t.url;
  renderCover(t);
  timeEl.textContent = saved ? `${fmt(saved.t)} · נותרו ${minutesLeft(saved)} דק׳` : '0:00';
  setFill(saved && saved.d ? saved.t / saved.d : 0);
  show();
  setMediaSession(t);
  if (opts.autoplay) audio.play().catch(() => {});
  syncPage();
}

// ---------- progress ----------
function setFill(ratio: number) {
  const r = Math.min(1, Math.max(0, ratio || 0));
  fill.style.width = `${r * 100}%`;
  if (!seeking) seek.value = String(Math.round(r * 1000));
}

function saveNow() {
  if (!current || !audio.duration || !isFinite(audio.duration)) return;
  const t = audio.currentTime;
  const d = audio.duration;
  progress.save({ t, d, at: Date.now(), track: current });
  lastSave = Date.now();
  if (t / d >= DONE_AT && !listened.has(current.id)) listened.set(current.id, true);
}

audio.addEventListener('timeupdate', () => {
  if (!audio.duration) return;
  setFill(audio.currentTime / audio.duration);
  timeEl.textContent = `${fmt(audio.currentTime)} · נותרו ${minutesLeft({ t: audio.currentTime, d: audio.duration })} דק׳`;
  if (Date.now() - lastSave > 5000) saveNow();
});
audio.addEventListener('pause', saveNow);
audio.addEventListener('ended', () => {
  saveNow();
  if (current) listened.set(current.id, true);
});
audio.addEventListener('play', () => syncPlaying(true));
audio.addEventListener('pause', () => syncPlaying(false));
audio.addEventListener('ratechange', () => (speedBtn.textContent = `${audio.playbackRate}×`));
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && saveNow());
window.addEventListener('pagehide', saveNow);

// ---------- controls ----------
const skip = (s: number) => {
  if (!audio.duration) return;
  audio.currentTime = Math.min(audio.duration - 0.5, Math.max(0, audio.currentTime + s));
};
const toggle = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());

toggleBtn.addEventListener('click', toggle);
$<HTMLButtonElement>('[data-back]').addEventListener('click', () => skip(-BACK));
$<HTMLButtonElement>('[data-fwd]').addEventListener('click', () => skip(FWD));
speedBtn.addEventListener('click', () => {
  const next = SPEEDS[(SPEEDS.indexOf(audio.playbackRate) + 1) % SPEEDS.length] ?? 1;
  audio.playbackRate = next;
  speed.set(next);
});
seek.addEventListener('input', () => {
  seeking = true;
  fill.style.width = `${+seek.value / 10}%`;
});
seek.addEventListener('change', () => {
  if (audio.duration) audio.currentTime = (+seek.value / 1000) * audio.duration;
  seeking = false;
});

// Keyboard: space = play/pause, ← 15s back, → 30s forward (outside form fields)
document.addEventListener('keydown', (e) => {
  if (!current || e.metaKey || e.ctrlKey || e.altKey) return;
  const tag = (e.target as HTMLElement).tagName;
  if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(tag) || (e.target as HTMLElement).isContentEditable) return;
  if (e.code === 'Space') { e.preventDefault(); toggle(); }
  else if (e.key === 'ArrowLeft') skip(-BACK);
  else if (e.key === 'ArrowRight') skip(FWD);
});

// ---------- lock screen / headphones ----------
function setMediaSession(t: Track) {
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = new MediaMetadata({
    title: t.title,
    artist: t.author,
    album: 'ספריית ההשקעות',
    artwork: t.cover ? [{ src: t.cover, sizes: '300x450' }] : [],
  });
  const ms = navigator.mediaSession;
  ms.setActionHandler('play', () => audio.play());
  ms.setActionHandler('pause', () => audio.pause());
  ms.setActionHandler('seekbackward', (d) => skip(-(d.seekOffset || BACK)));
  ms.setActionHandler('seekforward', (d) => skip(d.seekOffset || FWD));
  try {
    ms.setActionHandler('seekto', (d) => d.seekTime != null && (audio.currentTime = d.seekTime));
  } catch {}
}

// ---------- page sync (cards, buttons, resume shelf) ----------
function syncPlaying(playing: boolean) {
  root.classList.toggle('is-playing', playing);
  toggleBtn.setAttribute('aria-label', playing ? 'השהיה' : 'ניגון');
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  document.querySelectorAll<HTMLElement>('[data-play]').forEach((b) =>
    b.classList.toggle('is-playing', playing && b.dataset.slug === current?.slug),
  );
}

function syncPage() {
  const all = progress.all();
  const done = listened.all();
  document.querySelectorAll<HTMLElement>('.card[data-slug]').forEach((card) => {
    const p = all[card.dataset.slug!];
    const ratio = p && p.d ? p.t / p.d : 0;
    const isDone = done.has(+card.dataset.bookId!);
    card.classList.toggle('is-done', isDone);
    card.classList.toggle('in-progress', !isDone && ratio > 0.01);
    const bar = card.querySelector<HTMLElement>('.progress i');
    if (bar) bar.style.width = `${Math.round(ratio * 100)}%`;
  });
  document.querySelectorAll<HTMLElement>('.btn.primary[data-play]').forEach((b) => {
    const p = all[b.dataset.slug!];
    b.classList.toggle('has-progress', Boolean(p && p.t > 20 && (!p.d || p.t / p.d < DONE_AT)));
  });
  document.querySelectorAll<HTMLButtonElement>('[data-listened-toggle]').forEach((b) => {
    b.setAttribute('aria-pressed', String(done.has(+b.dataset.id!)));
  });
  renderResume();
  syncPlaying(!audio.paused);
}

function renderResume() {
  const box = document.querySelector<HTMLElement>('[data-resume]');
  if (!box) return;
  const p = progress.latest();
  // With a book in progress the home page shows "continue listening", unless the visitor chose the start view
  const showResume = Boolean(p) && hero.get() !== 'start';
  box.hidden = !showResume;
  const fallback = document.querySelector<HTMLElement>('[data-hero-static]');
  if (fallback) fallback.hidden = showResume;
  const back = document.querySelector<HTMLElement>('[data-hero-back]');
  if (back) {
    back.hidden = !(p && !showResume);
    back.querySelectorAll<HTMLElement>('[data-hero-back-title]').forEach((el) => (el.textContent = p?.track.title ?? ''));
  }
  if (!p) return;
  const t = p.track;
  const set = (sel: string, fn: (el: HTMLElement) => void) => box.querySelectorAll<HTMLElement>(sel).forEach(fn);
  set('[data-r-title]', (el) => (el.textContent = t.title));
  set('[data-r-author]', (el) => (el.textContent = t.author));
  set('[data-r-pct]', (el) => (el.textContent = `${Math.round((p.t / p.d) * 100)}%`));
  set('[data-r-left]', (el) => (el.textContent = `נותרו ${minutesLeft(p)} דק׳`));
  set('[data-r-link]', (el) => el.setAttribute('href', t.url));
  set('[data-r-cover]', (el) => {
    el.style.setProperty('--c', t.color);
    el.innerHTML = `<div class="ph" aria-hidden="true"><b></b><span></span></div>${t.cover ? `<img src="${t.cover}" alt="" onerror="this.remove()">` : ''}`;
    el.querySelector('b')!.textContent = t.title;
    el.querySelector('span')!.textContent = t.label;
  });
  set('[data-r-play]', (el) => {
    el.dataset.play = JSON.stringify(t);
    el.dataset.slug = t.slug;
  });
}

// Home page: switch between the start view and "continue listening"
document.addEventListener('click', (e) => {
  const sw = (e.target as HTMLElement).closest<HTMLElement>('[data-hero-switch]');
  if (!sw) return;
  hero.set(sw.dataset.heroSwitch === 'start' ? 'start' : 'resume');
  renderResume();
});

// Delegated clicks: any [data-play] button on any page drives the one player.
document.addEventListener('click', (e) => {
  const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-play]');
  if (btn) {
    e.preventDefault();
    const t = JSON.parse(btn.dataset.play!) as Track;
    if (current?.slug === t.slug && !audio.paused) audio.pause();
    else load(t, { autoplay: true });
    return;
  }
  const lt = (e.target as HTMLElement).closest<HTMLElement>('[data-listened-toggle]');
  if (lt) listened.set(+lt.dataset.id!, lt.getAttribute('aria-pressed') !== 'true');
});

// Navigation replaces <html> attributes; keep the page padding for the bar.
document.addEventListener('astro:after-swap', () => {
  if (!root.hidden) document.documentElement.classList.add('has-player');
});
document.addEventListener('library:state', syncPage);
document.addEventListener('astro:page-load', syncPage);

// Restore the last book (paused) after a full reload.
const lastTrack = last.get();
if (lastTrack?.src) load(lastTrack, { autoplay: false });
