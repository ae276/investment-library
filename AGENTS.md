# AGENTS.md: how to work on this repository

Hebrew (RTL) static site: recorded Hebrew summaries of investment books.
Built with Astro, deployed to GitHub Pages by GitHub Actions. Audio and covers live on Cloudflare R2, not in git.

## Layout

| Path | What it is |
|---|---|
| `content/books/<slug>.md` | **One file per book.** YAML front matter + the summary text in Markdown. The file name is the slug and the URL (`/books/<slug>/`). |
| `content/categories.yml` | The 20 categories, in site order. Books refer to a category by `id`. |
| `content/paths.yml` | Learning paths (home page and /paths/). `books:` is an ordered list of slugs. |
| `content/home.yml` | Which topic shelves come first on the home page (category ids). All other categories with books follow in site order. |
| `site.config.mjs` | **All addresses**: site URL, base path, R2 media URL, analytics token. Change a domain here only. |
| `src/content.config.ts` | The schema. The build fails if a book file doesn't match it. |
| `src/` | Layouts, components, pages, player and search scripts, styles. |
| `qa/copies.json` | Which books have a copy that Asaf supplied, and which file to summarize from. The files are in his Google Drive, never here. See "Book copies". |
| `qa/`, `.claude/agents/qa-*.md`, `.claude/commands/qa-run.md` | Quality control of the summaries before high-quality recording. Start with `qa/README.md`. |
| `scripts/record/` | Recording a summary with Gemini TTS (trial, one book). Start with `scripts/record/README.md`. Output goes to `recordings/`, which is not in git. |
| `narration/` | Derived read-aloud scripts. Not published, never a replacement for `content/books/`. |
| `scripts/migrate-legacy.mjs` | One-time migration from the old site. Do not run it again (it refuses to overwrite without `--force`). |
| `SYSTEM_REVIEW.md`, `docs/design/` | Audit and work plan. The current visual direction is "C · glass" (approved 04.12.2026): Heebo, warm neutral background with soft colour fields, glass surfaces, black pill buttons. |

## Add a book (no code changes)

1. Upload the audio to R2 as `audio/<slug>.mp3` and the cover as `covers/<slug>.jpg` (or `.png`/`.webp`).
2. Create `content/books/<slug>.md`:

```yaml
---
id: 550                       # unique, never reused
title: The Intelligent Investor
title_he: המשקיע הנבון         # shown on cards and as the page title
author: Benjamin Graham
author_he: בנג'מין גרהם
year: 1949
category: value-investing     # an id from content/categories.yml
status: recorded              # recorded = has audio; planned = not yet
blurb: "שניים-שלושה משפטים בעברית על הספר."
note: הערה קצרה (אופציונלי)
audio:
  file: the-intelligent-investor.mp3
  duration: 2110              # seconds, optional; otherwise estimated from word count
cover: the-intelligent-investor.jpg
added: 2026-12-04
---

Summary paragraphs, separated by a blank line.

## מקורות והיקף הסקירה

<div class="sources" dir="ltr">

- [Source title](https://example.com)

</div>
```

3. Open a PR. The build validates the file; merge when CI is green.

`cover` may also be a full `https://` URL (used for 28 classics whose covers come from Open Library).

Optional fields: `subtitle` (edition note), `tags`, `level` (`מבוא` / `בינוני` / `מתקדם`), `takeaways` (list, shown instead of the blurb at the top of the book page), `chapters` (`[{title, start}]`, seconds, shown as a clickable table of contents), `updated`, `provenance: unverified`, `qa_status` and `qa_date` (written only by the quality-control run), `rerecorded` (date of the final re-recording; see Rules).

To mark a planned book as recorded: add `audio.file`, change `status` to `recorded`, add the summary body.

## Book copies

Asaf supplies copies of books (PDF, EPUB, MOBI). A copy is the primary source for that book's summary: when a book has one, the summary is written from it, not from reviews.

- The files live in Asaf's Google Drive, in the folder named in `qa/copies.json` (`folder`), as `<slug>[-<edition>].<ext>`. They are never committed to this repository and never linked from it (the repository is public).
- `qa/copies.json` lists the books that have a copy, the file to summarize from (`primary`), and whether it has a text layer (`scan` needs OCR). **Before writing or reviewing a summary, look the book up there.** If it is listed, get the copy first. If you cannot get it, stop and ask Asaf; do not fall back to secondary sources.
- When Asaf uploads a new copy: check that it really is that book (title page, copyright page, page count), save it to the Drive folder under the book's slug, and add it to `qa/copies.json` in a PR. If the book is not in the list yet, add `content/books/<slug>.md` with `status: planned` in the same PR.
- The quotation limits in `qa/README.md` apply: at most 25 words per quote and 8 quotes per summary.

## Rules

- Work on a branch and open a PR. Never push to `main` directly. One task = one PR.
- Don't mix content changes and code changes in one PR.
- Never hard-code `r2.dev`, the site URL or `/investment-library` anywhere: use `site.config.mjs` / `url()` from `src/lib/books.ts`.
- Colours, fonts and spacing come from the tokens at the top of `src/styles/global.css` (light and dark). No new colours in components.
- The blurb is also the hover summary on every cover: keep it to 2-3 sentences.
- Every UI change is checked on mobile and desktop, light and dark (screenshots in the PR).
- Keep `listened_v1` (localStorage key) as is: users' "listened" marks depend on it.
- **Order inside a shelf.** Every shelf (home page, "more on this topic" on a book page, a category page) lists its books from the highest importance score to the lowest, using `order` in `qa/priority.json` (`byPriority()` in `src/lib/books.ts`). The rule applies only within one shelf: the order of the shelves themselves is unchanged. Learning paths keep their own curated order, and search ranks by relevance.
- **Only books with a summary appear on the site.** A file in `content/books/` with `status: planned` (no summary) is hidden everywhere (cards, shelves, categories, paths, search, no page). It stays in the work list. **Never delete a book file, or remove a book from the list, without Asaf's explicit approval.**
- **Draft vs final.** A book with a summary is shown with a "טיוטה" label until it is final: `qa_status` is `approved` / `approved-after-fixes` **and** the front-matter field `rerecorded: <date>` is set. Set `rerecorded` only in the PR that publishes the new final recording; the label disappears by itself. See "Publishing a final recording".

## Publishing a final recording

This is the last step of re-recording a book, and it belongs to whoever (person or agent) finishes uploading the final recording. A recording that is on R2 but not marked here still shows as a draft on the site, and the "גרסאות סופיות בלבד" filter does not count it.

1. **Before publishing:** the book's `qa_status` must be `approved` or `approved-after-fixes`. If it is not, do not publish; tell Asaf.
2. **Upload** the final MP3 to R2 as `audio/<slug>.mp3` (the same name replaces the old recording). Confirm the new file is really there.
3. **Then, in the same task, mark the book as final:** in `content/books/<slug>.md` add `rerecorded: <today, YYYY-MM-DD>`. If the file has `audio.duration` or `chapters`, update them to the new recording (remove `chapters` if they no longer match).
4. **Open a content-only PR** that changes only that book's file (one book or one batch of books, no code). When it is merged and deployed, the "טיוטה" label disappears and the filter counter goes up.
5. **Check after deploy:** the book page has no draft note, and the counter on the home page includes it. Update the status Sheet (see "Status Sheet"). Report the result to Asaf.

Do not set `rerecorded` before the new file is on R2 (the site would call the old audio final), and never for a book that is not QA-approved. Do not remove `rerecorded` unless Asaf asks.

## Quality control

Every recorded summary goes through `/qa-run` (five reviewer agents, a chief editor, a verifier) before it is re-recorded. Only books with `qa_status: approved` or `approved-after-fixes` go to recording. Pilot: one book per run; afterwards batches of 5. Spelling of names follows `qa/glossary.yml`; read-aloud rules are in `qa/tts-rules.md`. Check a summary mechanically with `node scripts/qa-lint.mjs <slug>`.

## Status Sheet

Asaf follows the state of every book in one Claude Sheet: **"ספריית ההשקעות: מצב כל הספרים"**, https://claude.ai/artifact/Kv8QQVgmzhozAUf3HYcwNB, sheet `מצב הספרים`, one row per book, found by its slug in column L (the table starts under a summary block; its header is the row that starts with `דירוג`).

**Every conversation and every agent that finishes an action that changes a book's status updates that book's row in the same task**, before reporting to Asaf:

| When | Column | Write |
|---|---|---|
| A copy of the book was uploaded, verified and saved in Drive (`ספריית ההשקעות - עותקי ספרים`) | D `עותק מקור` | `יש` |
| A QA run set `qa_status` to `approved` / `approved-after-fixes` and the PR was merged | E `כתיבה מחדש / עריכה` | `כן, נכתב מחדש מעותק הספר` or `כן, נערך ונבדק` |
| A final recording was uploaded and `rerecorded` merged | F `הקלטה מחדש`, G `גרסה סופית`, K `באתר` | the upload date, `כן`, `גרסה סופית` |
| A new book file was added, or `qa/priority.json` changed | a new row, or column A `דירוג` | all columns, as the rows above it |

**Summaries written from Asaf's own reviews.** A book whose summary was written from a review that Asaf wrote and supplied counts as written from a source copy, in the Sheet too: D `יש`, E `כן, נכתב מחדש מעותק הספר`. Such a summary is not marked `provenance: unverified`. This does not cover summaries written from other people's reviews.

Columns D, E, G and K are dropdowns: write one of their options. Rows whose G is `כן` turn green by themselves. Write the cells through the Claude Docs connector (its `guide` with `topic.sheets` first). If the connector is not available in the session, say so to Asaf in the report instead of skipping silently.

## Run locally

```bash
npm ci
npm run dev       # http://localhost:4321/investment-library/
npm run build     # validates all content and builds dist/
```
