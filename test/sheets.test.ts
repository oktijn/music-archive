import { expect, it } from 'vitest';
import { headers, parseTabs, changedCells, newRow } from '../src/lib/server/sheets/mapping.ts';
import { requestsFor } from '../src/lib/server/sheets/requests.ts';

const headings = headers.slice(0, -1);
const cells = ['', 'Artist', 'Title', 'EP', 'CD', 2000, '', 'A; B', 'Jazz; Soul', 'Bop;  Cool Jazz',
  'Owned', '', 4.5, 46360, 0, 'MA-000001', '', '', 123, 'https://example.org/a.jpg'];
const parsed = parseTabs([headings, [], cells]);
const [row] = parsed.records;
const tabs = { Library: { sheetId: 7, gridProperties: { rowCount: 100 } } };

it('reads physical rows, dates, links, tags and missing values', () => {
  expect(row).toMatchObject({
    id: 'MA-000001', acquired: '2026-12-04', value: 0, editionYear: null, discogsId: '123',
    artwork: cells[19], labels: ['A', 'B'], genres: ['Jazz', 'Soul'], styles: ['Bop', 'Cool Jazz']
  });
  expect(newRow(row)[13]).toEqual({ userEnteredValue: { numberValue: 46360 } });
  expect(newRow({ ...row, artist: '=TEST()' })[1]).toEqual({ userEnteredValue: { stringValue: '=TEST()' } });
});

it('leaves legacy columns unused and keeps subsequent cell offsets stable', () => {
  expect(row).not.toHaveProperty('priority');
  expect(row).not.toHaveProperty('rating');
  expect(newRow(row).slice(11, 13)).toEqual([{}, {}]);
  expect(changedCells(row, { ...row, status: 'Wishlist' }).map(c => c.column)).toEqual([10]);
});

it('refuses mismatched headings, missing IDs and ID collisions', () => {
  expect(() => parseTabs([['Artist'], cells])).toThrow();
  expect(() => parseTabs([headings, cells.slice(0, 15)])).toThrow();
  expect(() => parseTabs([headings, cells, cells])).toThrow();
});

it('writes only changed cells at the freshly resolved row index', () => {
  const record = { ...row, acquired: null };
  expect(changedCells(row, record)).toEqual([{ column: 13, cell: {} }]);
  expect(requestsFor(parsed, tabs, [{ kind: 'replace', before: row, record }])).toEqual([
    { updateCells: { start: { sheetId: 7, rowIndex: 2, columnIndex: 13 },
      fields: 'userEnteredValue', rows: [{ values: [{}] }] } }
  ]);
});

it('creates trash with headings, copies the full row and clears only managed values', () => {
  const deletedAt = '2026-01-01T00:00:00.000Z';
  const requests = requestsFor(parsed, tabs, [{ kind: 'replace', before: row, record: { ...row, deletedAt } }]);
  expect(requests).toMatchObject([
    { addSheet: { properties: { title: 'Trash' } } }, { updateCells: {} },
    { copyPaste: { source: { startRowIndex: 2, endColumnIndex: 20 } } },
    { updateCells: { start: { columnIndex: 20 } } },
    { repeatCell: { range: { sheetId: 7, endColumnIndex: 20 }, fields: 'userEnteredValue' } }
  ]);
  const restored = parseTabs([headings], [headers, [...cells, deletedAt]]);
  expect(restored.records).toEqual([{ ...row, deletedAt }]);
});
