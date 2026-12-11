import { beforeEach, expect, it, vi } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { Library } from '../src/lib/server/library.ts';
import { SheetsRepository } from '../src/lib/server/sheets/repository.ts';
import { headers } from '../src/lib/server/sheets/mapping.ts';

const request = vi.hoisted(() => vi.fn());
vi.mock('google-auth-library', () => ({
  JWT: class { request = request; }
}));

const row = ['', 'Artist', 'Title', 'Album', 'CD', 2001, '', '', '', '', 'Wishlist', 1, '', '', '', 'ID1'];
const sheet = (title: string, sheetId: number) => ({ properties: { title, sheetId, gridProperties: { rowCount: 100 } } });
const metadata = { data: { sheets: [sheet('Library', 10)] } };
const trashMeta = { data: { sheets: [...metadata.data.sheets, sheet('Trash', 20)] } };
const ranges = (rows: unknown[][], deleted?: unknown[][]) => ({
  data: { valueRanges: [
    { values: [headers.slice(0, -1), ...rows] },
    ...(deleted ? [{ values: [headers, ...deleted] }] : [])
  ] }
});

let library: Library;
beforeEach(() => {
  request.mockReset();
  library = new Library(new SheetsRepository('test-only', 'test'));
});

it('coalesces reads, resolves a moved ID on conversion, and invalidates the snapshot', async () => {
  const enriched = [...row];
  enriched[8] = 'Soul';
  request.mockResolvedValueOnce(metadata).mockResolvedValueOnce(ranges([row]))
    .mockResolvedValueOnce(metadata).mockResolvedValueOnce(ranges([[], enriched]))
    .mockResolvedValueOnce({ data: {} })
    .mockResolvedValueOnce(metadata).mockResolvedValueOnce(ranges([]));
  const [[original]] = await Promise.all([library.list(), library.list()]);
  expect(request).toHaveBeenCalledTimes(2);
  const { id, deletedAt, ...data } = original;
  await library.save({ action: 'edit', original, data: { ...data, status: 'Owned', rating: 4.5, value: 0 } });
  const updates = request.mock.calls[4][0].data.requests;
  expect(updates).toHaveLength(4);
  expect(updates.map((r: { updateCells: { start: object } }) => r.updateCells.start)).toEqual(
    [10, 11, 12, 14].map(columnIndex => ({ sheetId: 10, rowIndex: 2, columnIndex }))
  );
  expect(updates[1].updateCells.rows[0].values).toEqual([{}]);
  expect(updates[3].updateCells.rows[0].values).toEqual([{ userEnteredValue: { numberValue: 0 } }]);
  expect(await library.list()).toEqual([]);
});

it('uses an append with literal text, an immutable ID, and a row-relative cover formula', async () => {
  request.mockResolvedValueOnce(metadata).mockResolvedValueOnce(ranges([row])).mockResolvedValueOnce({ data: {} });
  await library.save({ action: 'add', data: {
    ...blankRelease('Owned'), artist: 'New', title: '=Formula', format: 'CD'
  } });
  const [change] = request.mock.calls[2][0].data.requests;
  const cells = change.appendCells.rows[0].values;
  expect(cells).toHaveLength(20);
  expect(cells[0].userEnteredValue.formulaValue).toContain('ROW()');
  expect(cells[2].userEnteredValue).toEqual({ stringValue: '=Formula' });
  expect(cells[15].userEnteredValue.stringValue).toMatch(/^MA-/);
});

it('restores with a single batch that copies A:T and clears A:U only on the source tab', async () => {
  const trash = ranges([row], [[...row.slice(0, 15), 'ID2', '', '', '', '', new Date().toISOString()]]);
  request.mockResolvedValueOnce(trashMeta).mockResolvedValueOnce(trash)
    .mockResolvedValueOnce(trashMeta).mockResolvedValueOnce(trash).mockResolvedValueOnce({ data: {} });
  const [, original] = await library.list();
  await library.save({ action: 'restore', original });
  expect(request.mock.calls[4][0].data.requests).toMatchObject([
    { copyPaste: { source: { sheetId: 20, endColumnIndex: 20 }, destination: { sheetId: 10, startRowIndex: 2 } } },
    { repeatCell: { range: { sheetId: 20, startRowIndex: 1, endColumnIndex: 21 } } }
  ]);
});

it('rejects stale permanent deletions and never leaks auth exceptions', async () => {
  const original: Release = { ...blankRelease('Owned'), id: 'moved', deletedAt: new Date().toISOString() };
  request.mockResolvedValueOnce(metadata).mockResolvedValueOnce(ranges([row]))
    .mockRejectedValueOnce(new Error('Sensitive details'));
  await expect(library.save({ action: 'delete', original, confirmed: true })).rejects.toThrow(/changed/);
  expect(request).toHaveBeenCalledTimes(2);
  await expect(library.list()).rejects.toThrow(/^Cannot read Google Sheets/);
});
