import { tags, type Release } from '../../music/release.ts';
import { equal, LibraryError } from '../library.ts';
import { recordSchema } from '../validation.ts';

export const columns = {
  artist: 'Artist', title: 'Title', type: 'Release type', format: 'Format',
  year: 'Release year', editionYear: 'Edition year', labels: 'Label', genres: 'Genre',
  styles: 'Style', status: 'Status',
  acquired: 'Acquisition date', value: 'Estimated value (EUR)', id: 'Internal ID',
  groupId: 'MusicBrainz release group ID', releaseId: 'MusicBrainz release ID',
  discogsId: 'Discogs release ID', artwork: 'Artwork URL', deletedAt: 'Deleted at'
} satisfies Record<keyof Release, string>;

// L and M remain reserved for compatibility with the shared workbook.
const fields: (keyof Release | null)[] = Object.keys(columns) as (keyof Release)[];
fields.splice(10, 0, null, null);
export const headers = ['Cover artwork', ...fields.map((key, index) =>
  key ? columns[key] : index === 10 ? 'Wishlist priority' : 'Personal rating'
)];
const epoch = Date.UTC(1899, 11, 30);
const day = 86_400_000;

export type Cell = string | number | boolean;
export type Tab = 'Library' | 'Trash';
export interface Location { tab: Tab; index: number }

export function readRow(row: Cell[], tab: Tab, index: number): Release {
  const values: Record<string, unknown> = {};
  fields.forEach((key, i) => {
    if (!key) return;
    const raw = row[i + 1];
    const text = String(raw ?? '').trim();
    if (['labels', 'genres', 'styles'].includes(key)) values[key] = tags(text);
    else if (['artist', 'title'].includes(key)) values[key] = text;
    else if (!text) values[key] = null;
    else if (['year', 'editionYear', 'value'].includes(key)) {
      values[key] = Number(text);
    } else if (key === 'acquired' && typeof raw === 'number' && raw >= 0 && raw < 3_000_000) {
      values[key] = new Date(epoch + raw * day).toISOString().slice(0, 10);
    } else values[key] = text;
  });

  const parsed = recordSchema.safeParse(values);
  if (!parsed.success || Boolean(parsed.data.deletedAt) !== (tab === 'Trash')) {
    const field = parsed.error?.issues[0]?.path[0] ?? 'deletedAt';
    throw new LibraryError(`Check ${String(field)} on ${tab} row ${index + 1}. No changes were made.`, 422);
  }
  return parsed.data;
}

export function parseTabs(library: Cell[][], trash?: Cell[][]) {
  const records: Release[] = [];
  const locations = new Map<string, Location>();
  function parse(rows: Cell[][], tab: Tab) {
    const expected = tab === 'Library' ? headers.slice(0, -1) : headers;
    if (!equal(rows[0], expected)) throw new LibraryError(`Unexpected ${tab} headings. Check the sheet before continuing.`, 422);
    rows.slice(1).forEach((row, i) => {
      if (!row.some(value => value !== '')) return;
      const index = i + 1;
      const record = readRow(row, tab, index);
      if (locations.has(record.id)) throw new LibraryError('Internal IDs must be unique across the archive.', 422);
      locations.set(record.id, { tab, index });
      records.push(record);
    });
  }
  parse(library, 'Library');
  if (trash) parse(trash, 'Trash');
  return { records, locations, next: { Library: library.length, Trash: trash?.length ?? 1 } };
}

export function cellValue(key: keyof Release, row: Release) {
  const value = row[key];
  if (value === null) return {};
  if (key === 'acquired') return { userEnteredValue: { numberValue: (Date.parse(String(value)) - epoch) / day } };
  if (typeof value === 'number') return { userEnteredValue: { numberValue: value } };
  return { userEnteredValue: { stringValue: Array.isArray(value) ? value.join('; ') : value } };
}

export function changedCells(before: Release, after: Release) {
  return fields.flatMap((key, i) => !key || equal(before[key], after[key]) ? []
    : [{ column: i + 1, cell: cellValue(key, after) }]);
}

export function newRow(record: Release) {
  // Sheets chooses the append location at commit time, so resolve the image in that row.
  const formulaValue = '=IFERROR(IMAGE(INDEX(T:T,ROW())),"")';
  return [
    { userEnteredValue: { formulaValue } },
    ...fields.slice(0, -1).map(key => key ? cellValue(key, record) : {})
  ];
}
