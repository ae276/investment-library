#!/usr/bin/env node
// Before the build: download covers given as full https:// URLs (e.g. Open Library)
// into public/covers/<slug>.jpg, so the site serves them itself and visitors never
// depend on the outside service. A failed download is skipped (the page then falls
// back to the remote URL), so this never fails the build.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';

const DIR = 'content/books';
const OUT = 'public/covers';
mkdirSync(OUT, { recursive: true });

const jobs = [];
for (const f of readdirSync(DIR).filter((f) => f.endsWith('.md'))) {
  const head = readFileSync(`${DIR}/${f}`, 'utf8').split('\n---')[0];
  const m = head.match(/^cover:\s*["']?(https:\/\/[^\s"']+)/m);
  if (!m) continue;
  const slug = f.slice(0, -3);
  if (!existsSync(`${OUT}/${slug}.jpg`)) jobs.push({ slug, url: m[1] });
}

let ok = 0, failed = [];
async function get({ slug, url }) {
  try {
    const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000) });
    const type = r.headers.get('content-type') || '';
    const buf = Buffer.from(await r.arrayBuffer());
    if (!r.ok || !type.startsWith('image/') || buf.length < 2000) throw new Error(`${r.status} ${type} ${buf.length}B`);
    writeFileSync(`${OUT}/${slug}.jpg`, buf);
    ok++;
  } catch (e) {
    failed.push(`${slug} (${e.message})`);
  }
}
const queue = [...jobs];
await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await get(queue.shift()); }));
console.log(`covers: ${ok} downloaded, ${jobs.length - ok} failed, ${readdirSync(OUT).length} cached`);
if (failed.length) console.log('  failed: ' + failed.join(', '));
