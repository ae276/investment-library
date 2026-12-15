// Local, per-browser listening state. All access is wrapped: storage can be
// unavailable (private mode, blocked cookies) and the site must still work.

export interface Track {
  slug: string;
  id: number;
  src: string;
  title: string;
  author: string;
  cover: string | null;
  color: string;
  label: string;
  url: string;
}
export interface Progress { t: number; d: number; at: number; track: Track }

const LISTENED = 'listened_v1'; // same key as the legacy site, so existing marks survive
const PROGRESS = 'il_progress_v1';
const SPEED = 'il_speed_v1';
const LAST = 'il_last_v1';
const HERO = 'il_hero_v1';

const read = <T>(k: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
};

export const listened = {
  all: () => new Set<number>(read<number[]>(LISTENED, [])),
  has: (id: number) => listened.all().has(id),
  set(id: number, on: boolean) {
    const s = listened.all();
    on ? s.add(id) : s.delete(id);
    write(LISTENED, [...s]);
    document.dispatchEvent(new CustomEvent('library:state'));
  },
};

export const progress = {
  all: () => read<Record<string, Progress>>(PROGRESS, {}),
  get: (slug: string) => progress.all()[slug],
  save(p: Progress) {
    const all = progress.all();
    all[p.track.slug] = p;
    write(PROGRESS, all);
  },
  clear(slug: string) {
    const all = progress.all();
    delete all[slug];
    write(PROGRESS, all);
  },
  /** Most recently played book that is not finished. */
  latest(): Progress | undefined {
    return Object.values(progress.all())
      .filter((p) => p.t > 20 && (!p.d || p.t / p.d < 0.95))
      .sort((a, b) => b.at - a.at)[0];
  },
};

/** Which top section the home page shows when a book is in progress: 'resume' (default) or 'start'. */
export const hero = {
  get: () => (read<string>(HERO, 'resume') === 'start' ? 'start' : 'resume') as 'start' | 'resume',
  set: (v: 'start' | 'resume') => write(HERO, v),
};

export const speed = {
  get: () => read<number>(SPEED, 1),
  set: (v: number) => write(SPEED, v),
};

export const last = {
  get: () => read<Track | null>(LAST, null),
  set: (t: Track) => write(LAST, t),
};

export const fmt = (s: number) => {
  if (!isFinite(s) || s < 0) s = 0;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
};
export const minutesLeft = (p: Pick<Progress, 't' | 'd'>) => Math.max(1, Math.round((p.d - p.t) / 60));
