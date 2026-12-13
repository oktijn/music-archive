import { hashName } from './color.ts';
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
  if (sort === 'title') return Array.from(String(value))[0].toLocaleUpperCase('en');
  return String(value);
}

export function displayFormat(row: Release) {
  if (row.status === 'Wishlist') return hashName(row.id) % 2 ? 'Vinyl' : 'CD';
  return row.format ?? 'Unknown';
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

type Slot = { record: Release; width: number; gap: number; label: string };
export type Shelf = { format: string; slots: Slot[] };
export const divider = 28;

// Pack each format independently, keeping the catalogue ordering within each run.
export function shelfRows(records: Release[], width: number, groupBy?: Sort) {
  const rows: Shelf[] = [];
  const formats = new Set(records.map(displayFormat));
  for (const format of [...formats].sort(collator.compare)) {
    let shelf: Shelf | undefined;
    let occupied = 0, last = '';
    for (const record of records) {
      if (displayFormat(record) !== format) continue;
      const name = groupBy ? groupName(record, groupBy) : '';
      const spine = format === 'Vinyl' ? 18 + hashName(record.id) % 6 : 25;
      let label = name === last ? '' : name;
      if (!shelf || occupied + spine + (label ? divider : 0) > width) {
        shelf = { format, slots: [] };
        rows.push(shelf);
        occupied = 0;
        label = name;
      }
      if (label) occupied += divider;
      const gap = occupied >= 75 && hashName(record.id) % 13 === 0 && occupied + spine + 13 <= width ? 13 : 0;
      shelf.slots.push({record, width:spine, gap, label});
      occupied += spine + gap;
      last = name;
    }
  }
  return rows;
}
