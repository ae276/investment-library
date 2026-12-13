#!/usr/bin/env node
// The quality-control queue: qa/state.json. One entry per recorded book.
//
//   node scripts/qa-state.mjs init            create state.json (keeps existing entries)
//   node scripts/qa-state.mjs next            the next book(s) to review: the next pilot book while the pilot
//                                             is running, afterwards the next batch of `batchSize` books,
//                                             in importance order (qa/priority.json)
//   node scripts/qa-state.mjs set <slug> <state> [--run <id>] [--scores '{"accuracy":5,...}']
//   node scripts/qa-state.mjs summary         counts per state
//
// States: pending, in-review, approved, approved-after-fixes, needs-decision, needs-rewrite.
// The last four are also written to the book's front matter as qa_status (by the orchestrator).

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';

const FILE = 'qa/state.json';
const STATES = ['pending', 'in-review', 'approved', 'approved-after-fixes', 'needs-decision', 'needs-rewrite'];
const DONE = new Set(['approved', 'approved-after-fixes', 'needs-decision', 'needs-rewrite']);
const WEIGHTS = { accuracy: 0.3, fidelity: 0.2, coverage: 0.2, structure: 0.1, language: 0.1, audio: 0.1 };

const load = () => JSON.parse(readFileSync(FILE, 'utf8'));
const save = (s) => writeFileSync(FILE, JSON.stringify(s, null, 2) + '\n');

const recorded = () =>
  readdirSync('content/books')
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.slice(0, -3))
    .filter((s) => /\nstatus: recorded\n/.test(readFileSync(`content/books/${s}.md`, 'utf8')))
    .sort();

export const weighted = (scores) =>
  Math.round(Object.entries(WEIGHTS).reduce((sum, [k, w]) => sum + (scores[k] ?? 0) * w, 0) * 100) / 100;

const [cmd, ...rest] = process.argv.slice(2);
const opt = (name) => {
  const i = rest.indexOf(`--${name}`);
  return i === -1 ? undefined : rest[i + 1];
};

if (cmd === 'init') {
  const s = existsSync(FILE) ? load() : { version: 1, batchSize: 5, pilot: [], books: {} };
  for (const slug of recorded()) s.books[slug] ??= { state: 'pending' };
  save(s);
  console.log(`${Object.keys(s.books).length} books in ${FILE}`);
} else if (cmd === 'next') {
  const s = load();
  const open = (slug) => !DONE.has(s.books[slug]?.state);
  const stuck = Object.keys(s.books).filter((k) => s.books[k].state === 'in-review');
  if (stuck.length) {
    console.log(stuck.join('\n'));
    console.error('(resuming books left in review)');
  } else {
    const pilot = s.pilot.filter(open);
    // Importance order from qa/priority.json (see qa/priority.md); books missing from it come last, alphabetically.
    const prio = existsSync('qa/priority.json') ? JSON.parse(readFileSync('qa/priority.json', 'utf8')).order : [];
    const keys = Object.keys(s.books);
    const ordered = [...prio.filter((k) => s.books[k]), ...keys.filter((k) => !prio.includes(k))];
    const list = pilot.length ? pilot.slice(0, 1) : ordered.filter(open).slice(0, s.batchSize);
    console.log(list.join('\n'));
    console.error(pilot.length ? `(pilot: one book at a time, ${pilot.length} left)` : `(batch of ${list.length})`);
  }
} else if (cmd === 'set') {
  const [slug, state] = rest;
  if (!STATES.includes(state)) throw new Error(`state must be one of ${STATES.join(', ')}`);
  const s = load();
  if (!s.books[slug]) throw new Error(`unknown book ${slug}`);
  const b = (s.books[slug] = { ...s.books[slug], state, date: new Date().toISOString().slice(0, 10) });
  if (opt('run')) b.run = opt('run');
  if (opt('scores')) {
    b.scores = JSON.parse(opt('scores'));
    b.weighted = weighted(b.scores);
  }
  save(s);
  console.log(slug, JSON.stringify(b));
} else if (cmd === 'summary') {
  const s = load();
  const counts = Object.fromEntries(STATES.map((k) => [k, 0]));
  for (const b of Object.values(s.books)) counts[b.state]++;
  const pilotDone = s.pilot.filter((p) => DONE.has(s.books[p]?.state)).length;
  console.log(`pilot ${pilotDone}/${s.pilot.length}`);
  for (const [k, v] of Object.entries(counts)) console.log(`${k.padEnd(22)} ${v}`);
} else {
  console.log('usage: qa-state.mjs init | next | set <slug> <state> [--run id] [--scores json] | summary');
}
