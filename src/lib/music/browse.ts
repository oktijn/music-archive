import { searchFor } from './text.ts';
import type { Release } from './release.ts';

export type Sort = 'artist' | 'title' | 'year' | 'genres' | 'styles';
export type Criteria = {
  query: string;
  genre: string;
  style: string;
  formats: string[];
};

export const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

function primary(row: Release, sort: Sort) {
  const value = row[sort];
  return Array.isArray(value) ? value[0] ?? null : value || null;
}

export function groupName(row: Release, sort: Sort) {
  const value = primary(row, sort);
  if (!value) return 'Unknown';
  if (sort === 'year') return Math.floor(Number(value) / 10) * 10 + 's';
  if (sort === 'artist' || sort === 'title') {
    const title = String(value).trimStart().normalize('NFC');
    if (!title) return 'Unknown';
    if (/^[A-Za-z]/.test(title)) return title[0].toUpperCase();
    return /^\p{Nd}/u.test(title) ? '#' : '*';
  }
  return String(value);
}

export function choices(rows: Release[], key: 'genres' | 'styles' | 'format') {
  return [...new Set(rows.flatMap(r => key === 'format' ? [r.format ?? 'Unknown'] : r[key]))]
    .sort(collator.compare);
}

export function browse(rows: Release[], filters: Criteria, sort: Sort, reverse: boolean) {
  const { query, formats, genre, style } = filters;
  const matches = searchFor(query);
  return rows.filter(r => {
    if (formats.length && !formats.includes(r.format ?? 'Unknown')) return false;
    if (genre && !r.genres.includes(genre)) return false;
    if (style && !r.styles.includes(style)) return false;
    return !query.trim() || matches(r);
  }).sort((a,b) => {
    const left = primary(a, sort), right = primary(b, sort);
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    const order = collator.compare(String(left), String(right));
    return (reverse ? -order : order) || collator.compare(a.artist, b.artist) || collator.compare(a.title, b.title);
  });
}
