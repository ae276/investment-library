import { readFileSync } from 'node:fs';
import YAML from 'yaml';
import type { Category } from './books';

/** Category ids for the home-page shelves (content/home.yml), validated against the categories. */
export function homeShelves(cats: Category[]): Category[] {
  const cfg = YAML.parse(readFileSync('content/home.yml', 'utf8')) as { shelves?: string[] };
  return (cfg.shelves ?? []).map((id) => {
    const c = cats.find((x) => x.id === id);
    if (!c) throw new Error(`content/home.yml: unknown category "${id}"`);
    return c;
  });
}
