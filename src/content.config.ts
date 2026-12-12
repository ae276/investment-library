import { defineCollection, reference } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

const slug = z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'lowercase-hyphenated slug');

const categories = defineCollection({
  loader: file('content/categories.yml'),
  schema: z.object({
    id: slug,
    name: z.string().min(1),
    description: z.string().optional(),
  }),
});

const books = defineCollection({
  // The file name (without .md) is the book's slug and URL: /books/<slug>/
  loader: glob({ pattern: '*.md', base: 'content/books' }),
  schema: z
    .object({
      id: z.number().int().positive(),
      title: z.string().min(1),
      title_he: z.string().min(1),
      author: z.string().min(1),
      author_he: z.string().min(1),
      // Edition / publication line shown under the author on the book page
      subtitle: z.string().optional(),
      year: z.number().int().min(1500).max(2100).optional(),
      category: reference('categories'),
      tags: z.array(z.string()).default([]),
      level: z.enum(['מבוא', 'בינוני', 'מתקדם']).optional(),
      status: z.enum(['recorded', 'planned']),
      blurb: z.string().optional(),
      note: z.string().optional(),
      // Catalog flag carried over from the original list
      src: z.boolean().default(false),
      // The summary's sources section flags that the original book was not available
      provenance: z.enum(['unverified']).optional(),
      takeaways: z.array(z.string()).optional(),
      audio: z
        .object({
          file: z.string().regex(/\.mp3$/),
          duration: z.number().positive().optional(), // seconds
          bytes: z.number().int().positive().optional(),
        })
        .optional(),
      chapters: z.array(z.object({ title: z.string(), start: z.number().nonnegative() })).optional(),
      cover: z.string().regex(/\.(jpg|jpeg|png|webp)$/).optional(),
      added: z.coerce.date().optional(),
      updated: z.coerce.date().optional(),
      // Quality control (qa/README.md). Only "approved" books go to high-quality recording.
      qa_status: z.enum(['approved', 'approved-after-fixes', 'needs-decision', 'needs-rewrite']).optional(),
      qa_date: z.coerce.date().optional(),
      // Date the book was re-recorded in its final version after passing quality control.
      // Written only by the re-recording step. A book is shown as a draft until it has both an
      // approved qa_status and this date (see isFinal in src/lib/books.ts).
      rerecorded: z.coerce.date().optional(),
    })
    .superRefine((b, ctx) => {
      if (b.status === 'recorded' && !b.audio)
        ctx.addIssue({ code: 'custom', message: 'status "recorded" requires audio.file' });
      if (b.status === 'planned' && b.audio)
        ctx.addIssue({ code: 'custom', message: 'status "planned" must not have audio' });
    }),
});

const paths = defineCollection({
  loader: file('content/paths.yml'),
  schema: z.object({
    id: slug,
    name: z.string().min(1),
    description: z.string().optional(),
    books: z.array(reference('books')).min(2),
  }),
});

export const collections = { books, categories, paths };
