import { normalize, type Release } from './release.ts';

export type Sort = 'artist' | 'title' | 'year';
export type Criteria = {
  query: string;
  genre: string;
  style: string;
  formats: string[];
};

export const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

export function choices(rows: Release[], key: 'genres' | 'styles' | 'format') {
  return [...new Set(rows.flatMap(r => key === 'format' ? [r.format ?? 'Unknown'] : r[key]))]
    .sort(collator.compare);
}

export function browse(rows: Release[], filters: Criteria, sort: Sort, reverse: boolean) {
  const { query, formats, genre, style } = filters;
  const terms = normalize(query).split(' ').filter(Boolean);
  return rows.filter(r => {
    if (formats.length && !formats.includes(r.format ?? 'Unknown')) return false;
    if (genre && !r.genres.includes(genre)) return false;
    if (style && !r.styles.includes(style)) return false;
    if (!query.trim()) return true;
    const label = r.artist + ' ' + r.title;
    if (!terms.length) return label.includes(query.trim());
    const haystack = normalize(label);
    return terms.every(term => haystack.includes(term));
  }).sort((a,b) => {
    const left = a[sort], right = b[sort];
    if (left === null || right === null) return Number(left === null) - Number(right === null);
    const order = collator.compare(String(left), String(right));
    return (reverse ? -order : order) || collator.compare(a.artist, b.artist) || collator.compare(a.title, b.title);
  });
}

export function shelfRows(records: Release[], width: number, vinyl: boolean) {
  const rows: { record: Release; width: number }[][] = [];
  let occupied = 0;
  for (const record of records) {
    const spine = vinyl ? 19 + (record.id.charCodeAt(record.id.length - 1) % 7) : 25;
    if (!rows.length || occupied + spine > width) {
      rows.push([]);
      occupied = 0;
    }
    rows[rows.length - 1].push({ record, width: spine });
    occupied += spine;
  }
  return rows;
}
