import { normalize, type Release } from './release.ts';

type Field = {
  key: keyof Release;
  label: string;
  kind: 'text' | 'choice' | 'number' | 'date';
  step?: number;
};

export const fields: Field[] = [
  { key: 'artist', label: 'Artist', kind: 'text' },
  { key: 'title', label: 'Title', kind: 'text' },
  { key: 'format', label: 'Format', kind: 'choice' },
  { key: 'type', label: 'Release type', kind: 'choice' },
  { key: 'genres', label: 'Genre', kind: 'choice' },
  { key: 'styles', label: 'Style', kind: 'choice' },
  { key: 'labels', label: 'Label', kind: 'choice' },
  { key: 'status', label: 'Status', kind: 'choice' },
  { key: 'year', label: 'Release year', kind: 'number' },
  { key: 'editionYear', label: 'Edition year', kind: 'number' },
  { key: 'rating', label: 'Rating', kind: 'number', step: 0.5 },
  { key: 'priority', label: 'Priority', kind: 'choice' },
  { key: 'acquired', label: 'Acquisition date', kind: 'date' },
  { key: 'value', label: 'Value (€)', kind: 'number', step: 0.01 }
];

export type Criteria = Record<string, string>;
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });

// Within each priority, show each artist once before filling the remaining spaces.
export function featured(records: Release[], limit = 6) {
  const picks: Release[] = [];
  for (const priority of [1, 2, 3, null]) {
    const artists = new Set<string>();
    const repeats: Release[] = [];
    for (const release of records) {
      if (release.priority !== priority) continue;
      if (artists.has(release.artist)) repeats.push(release);
      else picks.push(release);
      artists.add(release.artist);
      if (picks.length === limit) return picks;
    }
    picks.push(...repeats.slice(0, limit - picks.length));
    if (picks.length === limit) break;
  }
  return picks;
}

export function choices(records: Release[], key: keyof Release) {
  const values = records.flatMap(row => {
    const value = row[key];
    return Array.isArray(value) ? value : value === null ? [] : [String(value)];
  });
  return [...new Set(values)].sort(collator.compare);
}

function includes(text: string, query: string) {
  const needle = normalize(query);
  return needle ? normalize(text).includes(needle) : text.includes(query.trim());
}

export function browse(records: Release[], query: string, criteria: Criteria, sort: keyof Release, reverse: boolean) {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  const filters = fields.filter(f => criteria[f.key] || criteria[f.key + 'Max']);
  const hits = records.filter(record => {
    if (terms.length) {
      const text = [record.artist, record.title, ...record.labels, ...record.genres, ...record.styles,
        record.year, record.format, record.id].join(' ');
      if (!terms.every(term => includes(text, term))) return false;
    }
    return filters.every(({ key, kind }) => {
      const value = record[key];
      const min = criteria[key];
      const max = criteria[key + 'Max'];
      if (min === '__missing') return value === null || value === '' || (Array.isArray(value) && !value.length);
      if (value === null) return false;
      if (kind === 'choice') return Array.isArray(value) ? value.includes(min) : String(value) === min;
      if (kind === 'text') return includes(String(value), min);
      if (kind === 'date') return (!min || String(value) >= min) && (!max || String(value) <= max);
      return (!min || Number(value) >= Number(min)) && (!max || Number(value) <= Number(max));
    });
  });
  return hits.sort((a, b) => {
    const left = a[sort], right = b[sort];
    const missing = (v: typeof left) => Number(v === null || String(v) === '');
    const unknown = missing(left) - missing(right);
    if (unknown) return unknown;
    const order = typeof left === 'number' && typeof right === 'number'
      ? left - right : collator.compare(String(left), String(right));
    return (reverse ? -order : order) || collator.compare(a.artist, b.artist) || collator.compare(a.title, b.title);
  });
}
