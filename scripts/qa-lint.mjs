#!/usr/bin/env node
// Mechanical read-aloud checks for book summaries (qa/tts-rules.md, the rules marked 🤖).
// It only reports; it never changes a file. The qa-audio agent and the verifier use its output.
//
//   node scripts/qa-lint.mjs                     all recorded books, summary table
//   node scripts/qa-lint.mjs <slug> [<slug>...]  these books, every finding
//   node scripts/qa-lint.mjs <slug> --json       findings as JSON (the qa finding format)
//   node scripts/qa-lint.mjs --glossary          how often each glossary form appears today
//   --include-draft                              also enforce glossary entries still in draft
//   --strict                                     exit 1 if any major finding (for CI)

import { readFileSync, readdirSync } from 'node:fs';
import { parse } from 'yaml';

const BOOKS = 'content/books';
const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const slugs = args.filter((a) => !a.startsWith('--'));

const NIQQUD = /[֑-ׇ]/g;
const HEB = 'א-ת';
const PREFIX = `(?<![${HEB}֑-ׇ'׳])(?:[והבלמשכ]{0,2})`;
const END = `(?![${HEB}֑-ׇ'׳])`;
const KNOWN_ACRONYMS = ['אג"ח', 'אג"חי', 'מו"לים', 'ארה"ב', 'דו"ח', 'דו"חות', 'נדל"ן', 'מנכ"ל', 'מנכ"לים', 'מו"ל', 'צה"ל', 'ת"א', 'סמנכ"ל', 'יו"ר', 'חו"ל', 'בע"מ', 'עו"ד', 'רו"ח', 'מו"מ', 'אח"כ', 'בי"ס', 'ש"ח'];
const SOURCES_HEADING = /^## (?:מקורות|היקף הסקירה)/m;

export function readBook(slug) {
  const raw = readFileSync(`${BOOKS}/${slug}.md`, 'utf8');
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${slug}: no front matter`);
  const data = parse(m[1]);
  const body = m[2];
  const cut = body.search(SOURCES_HEADING);
  const spoken = cut === -1 ? body : body.slice(0, cut);
  // Paragraphs are numbered from 1, in the spoken text only, the way the reviewers cite them.
  const paragraphs = spoken.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  return { slug, data, body, spoken, paragraphs };
}

export function loadGlossary(includeDraft) {
  const g = parse(readFileSync('qa/glossary.yml', 'utf8'));
  return [...(g.people || []), ...(g.terms || [])].filter((e) => includeDraft || e.status === 'approved');
}

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const formRegex = (form) => new RegExp(`${PREFIX}${esc(form)}${END}`, 'g');
// A variant match that is really the canonical form with a prefix letter (ולטון inside וולטון) is not a variant.
const isForm = (token, form) => new RegExp(`^(?:[והבלמשכ]{0,2})${esc(form)}$`).test(token);
export const variantMatches = (text, entry, variant) =>
  [...text.matchAll(formRegex(variant))].filter((m) => !isForm(m[0], entry.he));

// Letters and digits only, so "The Bankers' New Clothes" in the text matches the title with or without the apostrophe.
const normLatin = (s) => s.toLowerCase().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
// Strip up to three one-letter Hebrew prefixes (ו, ה, ב, ל, מ, ש, כ) and look the rest up in the known list.
const knownAcronym = (w) => {
  let t = w.replace('״', '"');
  for (let i = 0; i <= 3; i++) {
    if (KNOWN_ACRONYMS.includes(t)) return true;
    if (!/^[והבלמשכ]/.test(t) || t.indexOf('"') <= 1) return false;
    t = t.slice(1);
  }
  return false;
};
const words = (s) => s.split(/\s+/).filter(Boolean).length;
const clip = (s, n = 60) => (s.length > n ? s.slice(0, n) + '…' : s);

export function lint(book, glossary) {
  const out = [];
  const add = (rule, severity, paragraph, quote, problem, proposal) =>
    out.push({
      id: `lint-${String(out.length + 1).padStart(2, '0')}`,
      reviewer: 'lint',
      dimension: 'audio',
      rule,
      severity,
      location: { paragraph, quote },
      problem,
      ...(proposal ? { proposal } : {}),
      confidence: 1,
    });
  const title = String(book.data.title || '');

  book.paragraphs.forEach((p, i) => {
    const n = i + 1;
    const plain = p.replace(NIQQUD, '');

    for (const m of plain.matchAll(/[^\s]*\d[^\s]*/g)) add(1, 'major', n, m[0], 'ספרות בטקסט המוקרא; לכתוב במילים');
    for (const m of plain.matchAll(/[%$€£₪&/+=<>#—]/g))
      add(2, 'major', n, clip(plain.slice(Math.max(0, m.index - 20), m.index + 20)), `סימן "${m[0]}" בטקסט המוקרא`);
    if (/[()]/.test(plain)) add(3, 'minor', n, clip(plain.match(/[^.]*\([^)]*\)?/)?.[0] ?? '('), 'סוגריים; להפוך למשפט או לפסוקית');
    for (const m of plain.matchAll(/[A-Za-z][A-Za-z'’.\- ]*[A-Za-z]|[A-Za-z]/g)) {
      const allowed = n === 1 && normLatin(m[0]) && normLatin(title).includes(normLatin(m[0]));
      if (!allowed) add(4, 'major', n, m[0], 'אותיות לטיניות; לכתוב בעברית כפי שזה נשמע');
    }
    for (const m of plain.matchAll(new RegExp(`[${HEB}]+["״][${HEB}]+`, 'g'))) {
      if (knownAcronym(m[0])) continue;
      // An opening quotation mark after a prefix letter (ב"מחיר ההון") is a quote, not an acronym:
      // it is closed again before the sentence ends.
      const before = m[0].split(/["״]/)[0];
      const rest = plain.slice(m.index + m[0].length).split(/[.!?]/)[0];
      if (/^[והבלמשכ]{1,3}$/.test(before) && /["״]/.test(rest)) continue;
      add(5, 'minor', n, m[0], 'ראשי תיבות שאינם ברשימת המוכרים; לכתוב במלואם');
    }
    if (/׳/.test(plain)) add(6, 'minor', n, plain.match(new RegExp(`[${HEB}]*׳[${HEB}]*`))[0], 'גרש עברי ׳ במקום אפוסטרוף \'', { old: '׳', new: "'" });
    for (const s of plain.split(/(?<=[.!?])\s+/)) {
      const w = words(s);
      if (w > 50) add(7, 'major', n, clip(s), `משפט של ${w} מילים`);
      else if (w > 35) add(7, 'minor', n, clip(s), `משפט של ${w} מילים`);
    }
    if (/^\s*(#|[-*+] |\d+\. )/m.test(p) || /\*\*|__|\[[^\]]+\]\(|\[\^/.test(p))
      add(8, 'major', n, clip(p.split('\n')[0]), 'עיצוב (כותרת, רשימה, הדגשה או קישור) בטקסט המוקרא');
    const tokens = p.split(/\s+/);
    const vocalized = tokens.filter((t) => NIQQUD.test(t)).length;
    NIQQUD.lastIndex = 0;
    if (tokens.length >= 8 && vocalized / tokens.length > 0.3)
      add(10, 'minor', n, clip(p), `ניקוד על ${vocalized} מתוך ${tokens.length} מילים; ניקוד חלקי בלבד`);
    if (words(plain) > 180) add(13, 'minor', n, clip(plain), `פסקה של ${words(plain)} מילים`);

    for (const e of glossary) {
      if (e.scope && !e.scope.includes(book.slug)) continue;
      for (const v of e.variants || []) {
        for (const m of variantMatches(plain, e, v))
          add(9, 'minor', n, m[0], `"${v}" במקום "${e.he}" (${e.en})`, { old: m[0], new: m[0].replace(v, e.he) });
      }
    }
  });
  return out;
}

function recordedSlugs() {
  return readdirSync(BOOKS)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.slice(0, -3))
    .filter((s) => /\nstatus: recorded\n/.test(readFileSync(`${BOOKS}/${s}.md`, 'utf8')));
}

function glossaryReport() {
  const all = recordedSlugs().map(readBook);
  for (const e of loadGlossary(true)) {
    const books = e.scope ? all.filter((b) => e.scope.includes(b.slug)) : all;
    const text = books.map((b) => b.spoken.replace(NIQQUD, '')).join('\n');
    const counts = [`${e.he}=${(text.match(formRegex(e.he)) || []).length}`, ...(e.variants || []).map((v) => `${v}=${variantMatches(text, e, v).length}`)];
    console.log(`${e.en.padEnd(28)} ${e.status.padEnd(8)} ${counts.join('  ')}`);
  }
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  if (flags.has('--glossary')) {
    glossaryReport();
  } else {
    const glossary = loadGlossary(flags.has('--include-draft'));
    const list = slugs.length ? slugs : recordedSlugs();
    let majors = 0;
    const results = list.map((s) => {
      const f = lint(readBook(s), glossary);
      majors += f.filter((x) => x.severity === 'major').length;
      return { slug: s, findings: f };
    });
    if (flags.has('--json')) {
      console.log(JSON.stringify(slugs.length === 1 ? results[0].findings : results, null, 2));
    } else if (slugs.length) {
      for (const r of results) {
        console.log(`\n${r.slug}: ${r.findings.length} findings`);
        for (const f of r.findings)
          console.log(`  [${f.severity}] כלל ${f.rule}, פסקה ${f.location.paragraph}: ${f.problem} | ${f.location.quote}`);
      }
    } else {
      const byRule = {};
      let withAny = 0;
      for (const r of results) {
        if (r.findings.length) withAny++;
        for (const f of r.findings) byRule[f.rule] = (byRule[f.rule] || new Set()).add(r.slug);
      }
      console.log(`${results.length} books, ${withAny} with findings`);
      for (const [rule, set] of Object.entries(byRule).sort((a, b) => a[0] - b[0]))
        console.log(`  rule ${rule}: ${set.size} books`);
    }
    if (flags.has('--strict') && majors) process.exit(1);
  }
}
