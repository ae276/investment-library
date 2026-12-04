#!/usr/bin/env node
// After `astro build`: keep the legacy addresses working.
// text/<slug>.html (old summary pages) → books/<slug>/
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { SITE } from '../site.config.mjs';

const dist = 'dist';
const slugs = readdirSync(`${dist}/books`, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
const page = (to) => {
  const abs = `${SITE.url}${to}`;
  return `<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title>הדף עבר</title>` +
    `<link rel="canonical" href="${abs}"><meta name="robots" content="noindex">` +
    `<meta http-equiv="refresh" content="0;url=${to}"><script>location.replace(${JSON.stringify(to)}+location.hash)</script>` +
    `</head><body><a href="${to}">הדף עבר לכתובת חדשה</a></body></html>`;
};
mkdirSync(`${dist}/text`, { recursive: true });
for (const s of slugs) writeFileSync(`${dist}/text/${s}.html`, page(`${SITE.base}/books/${s}/`));
// The one orphan legacy file with a truncated name
writeFileSync(`${dist}/text/the-little-book-that-builds-we.html`, page(`${SITE.base}/books/the-little-book-that-builds-wealth/`));
console.log(`redirects: ${slugs.length + 1} legacy summary URLs`);
