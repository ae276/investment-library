#!/usr/bin/env node
// One-time migration of the legacy site (books.js + text/*.html) into
// content/books/<slug>.md. Reads the legacy files from a git commit, so it can
// be re-run at any time and always produces the same output.
//
//   node scripts/migrate-legacy.mjs [legacy-ref] [--force]
//
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import vm from 'node:vm';
import * as cheerio from 'cheerio';
import YAML from 'yaml';

const REF = process.argv.slice(2).find((a) => !a.startsWith('--')) || '4d49293'; // last commit of the legacy site
const OUT = 'content/books';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });

// ---------- legacy catalog ----------
const ctx = {};
vm.createContext(ctx);
vm.runInContext(git('show', `${REF}:books.js`).replace(/\bconst\s+/g, 'var '), ctx);
let BOOKS = ctx.BOOKS.map((b) => ({ ...b }));

// ---------- data repairs ----------
// Rows split in two by the original PDF extraction: merge the fragment into its book.
const MERGES = {
  141: { into: 140, book: 'Fundamentals of Corporate Credit Analysis', note: 'גישת S&P לניתוח אשראי' },
  149: { into: 148, book: 'Corporate Financial Distress, Restructuring, and Bankruptcy', author: 'Edward Altman, Edith Hotchkiss & Wei Wang' },
  158: { into: 157, book: 'The Handbook of Loan Syndications and Trading', author: 'LSTA (Allison Taylor & Alicia Sansone)' },
  163: { into: 162, book: 'Securitization: Structuring and Investment Analysis', author: 'Andrew Davidson et al.' },
  166: { into: 165, book: 'Collateralized Debt Obligations: Structures and Analysis', author: 'Douglas Lucas, Laurie Goodman & Frank Fabozzi' },
  175: { into: 174, book: 'Risk Management and Financial Institutions', note: 'ספר כולל: סיכונים, רגולציה ובאזל' },
  192: { into: 191 }, // stray fragment of the title of 191
};
const FIXES = {
  33: { author: 'Warren Buffett (ed. Lawrence Cunningham)' },
  34: { author: 'Charlie Munger (ed. Peter Kaufman)' },
  42: { author: 'Bruce Greenwald et al.' },
  78: { author: 'Jerald Pinto et al. (CFA Institute)' },
  87: { author: 'Thomas R. Robinson et al. (CFA Institute)' },
  126: { author: 'Frank J. Fabozzi & Irving M. Pollack (eds.)' },
  164: { author: 'Frank Fabozzi (ed.)', note: 'ספר עיון על MBS' },
  165: { note: 'CDO ו-CLO' },
  180: { author: 'Bart Baesens, Daniel Rösch & Harald Scheule', note: 'מודלים סטטיסטיים בפועל' },
  390: { author: 'David Besanko et al.' },
  418: { note: 'Benchmark בבועת הדוט קום' },
  538: { author: 'Cliff Asness et al.' },
};
for (const [fid, m] of Object.entries(MERGES)) {
  const target = BOOKS.find((b) => b.id === m.into);
  const { into, ...fields } = m;
  Object.assign(target, fields);
  BOOKS = BOOKS.filter((b) => b.id !== +fid);
}
for (const b of BOOKS) {
  Object.assign(b, FIXES[b.id] || {});
  b.book = b.book.replace(/\s+/g, ' ').trim();
  b.author = b.author.replace(/\s+/g, ' ').trim();
  b.note = (b.note || '').replace(/\s+/g, ' ').trim();
}

// ---------- Hebrew names ----------
const HE = {};
for (const line of readFileSync('scripts/data/hebrew-names.tsv', 'utf8').split('\n')) {
  if (!line.trim() || line.startsWith('#')) continue;
  const [id, title_he, author_he] = line.split('\t');
  HE[+id] = { title_he: title_he.trim(), author_he: author_he.trim() };
}

// ---------- categories ----------
const CATS = YAML.parse(readFileSync('content/categories.yml', 'utf8'));
const catId = (name) => {
  const clean = name.replace(/^\d+\.\s*/, '').trim();
  const c = CATS.find((c) => c.name === clean);
  if (!c) throw new Error(`Unknown category: ${name}`);
  return c.id;
};

// ---------- slugs ----------
const slugify = (s) =>
  s.normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const used = new Set();
for (const b of BOOKS) {
  let s = b.audio ? b.audio.replace(/\.mp3$/, '') : slugify(b.book) || `book-${b.id}`;
  if (used.has(s)) s = `${s}-${slugify(b.author.split(/[ ,&]/).filter(Boolean).pop() || String(b.id))}`;
  if (used.has(s)) s = `${s}-${b.id}`;
  used.add(s);
  b.slug = s;
}

// ---------- date each summary was added (from git history) ----------
const added = {};
for (const line of git('log', REF, '--diff-filter=A', '--format=@%aI', '--name-only', '--', 'text/').split('\n')) {
  if (line.startsWith('@')) var date = line.slice(1, 11);
  else if (line.startsWith('text/')) added[line.slice(5).replace(/\.html$/, '')] ??= date;
}

// ---------- HTML summary → Markdown ----------
const escText = (t) => t.replace(/\s+/g, ' ').replace(/([\\`*_\[\]<>|])/g, '\\$1');
const inline = ($, el) =>
  $(el).contents().toArray().map((n) => {
    if (n.type === 'text') return escText(n.data);
    if (n.type !== 'tag') return '';
    if (n.name === 'a') return `[${inline($, n).trim()}](${$(n).attr('href')})`;
    if (n.name === 'strong' || n.name === 'b') return `**${inline($, n).trim()}**`;
    if (n.name === 'em' || n.name === 'i') return `*${inline($, n).trim()}*`;
    if (n.name === 'br') return ' ';
    return inline($, n);
  }).join('');
const block = (s) => s.trim().replace(/^([#>+-]|\d+\.)/, '\\$1');
const escHtml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function convert(html) {
  const $ = cheerio.load(html);
  const meta = { subtitle: $('header > p').first().text().trim() || undefined };
  const out = [];
  const walk = (nodes) => {
    for (const el of nodes) {
      if (el.type !== 'tag') continue;
      const $el = $(el);
      switch (el.name) {
        case 'audio': break;
        case 'p':
          if ($el.hasClass('coverage-note')) out.push(`<p class="coverage-note">${escHtml($el.text().replace(/\s+/g, ' ').trim())}</p>`);
          else if ($el.text().trim()) out.push(block(inline($, el)));
          break;
        case 'h2': out.push(`## ${$el.text().trim()}`); break;
        case 'h3': out.push(`### ${$el.text().trim()}`); break;
        case 'ul':
        case 'ol': {
          const items = $el.children('li').toArray().map((li, i) => `${el.name === 'ol' ? `${i + 1}.` : '-'} ${inline($, li).trim()}`);
          const ltr = $el.attr('dir') === 'ltr';
          out.push((ltr ? '<div class="sources" dir="ltr">\n\n' : '') + items.join('\n') + (ltr ? '\n\n</div>' : ''));
          break;
        }
        case 'section':
          if ($el.attr('data-source-provenance') === 'unverified') meta.provenance = 'unverified';
          walk($el.children().toArray());
          break;
        default:
          throw new Error(`Unhandled element <${el.name}>`);
      }
    }
  };
  walk($('main').children().toArray());
  return { meta, body: out.join('\n\n') + '\n' };
}

// The legacy header line is "Author (year)" or "Author | edition note".
// Keep only the part that adds something beyond author and year.
function editionNote(line) {
  if (!line) return undefined;
  if (line.includes('|')) return line.split('|').slice(1).join('|').trim() || undefined;
  const m = line.match(/\(([^()]*)\)\s*$/);
  if (!m || /^\s*\d{4}\s*$/.test(m[1]) || /ואחרים/.test(m[1])) return undefined;
  return m[1].trim();
}

// ---------- write ----------
// Book files are edited by hand after the migration; never overwrite them by accident.
if (existsSync(OUT) && readdirSync(OUT).length && !process.argv.includes('--force')) {
  console.error(`${OUT} already has files. This would overwrite every book. Re-run with --force only if that is intended.`);
  process.exit(1);
}
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const report = { recorded: 0, planned: 0, merged: Object.keys(MERGES).length, missingHebrew: [] };
for (const b of BOOKS) {
  const he = HE[b.id];
  if (!he) report.missingHebrew.push(b.id);
  const fm = {
    id: b.id,
    title: b.book,
    title_he: he?.title_he ?? b.book,
    author: b.author,
    author_he: he?.author_he ?? b.author,
  };
  let body = '';
  if (b.audio) {
    const { meta, body: md } = convert(git('show', `${REF}:text/${b.slug}.html`));
    body = md;
    const edition = editionNote(meta.subtitle);
    if (edition) fm.subtitle = edition;
    var provenance = meta.provenance;
  } else var provenance = undefined;
  if (b.year) fm.year = b.year;
  fm.category = catId(b.cat);
  fm.status = b.audio ? 'recorded' : 'planned';
  if (b.blurb) fm.blurb = b.blurb.trim();
  if (b.note) fm.note = b.note;
  if (b.src) fm.src = true;
  if (provenance) fm.provenance = provenance;
  if (b.audio) fm.audio = { file: b.audio };
  if (b.cover) fm.cover = b.cover;
  if (b.audio && added[b.slug]) fm.added = added[b.slug];
  report[fm.status]++;
  const yaml = YAML.stringify(fm, { lineWidth: 0 });
  writeFileSync(`${OUT}/${b.slug}.md`, `---\n${yaml}---\n${body ? '\n' + body : ''}`);
}
console.log(report);
