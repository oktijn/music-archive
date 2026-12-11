import type { Change } from '../library.ts';
import { changedCells, headers, newRow, type parseTabs, type Tab } from './mapping.ts';

export type Sheet = { sheetId: number; gridProperties: { rowCount: number } };
export type Sheets = { Library: Sheet; Trash?: Sheet };

function range(sheetId: number, row: number, startColumnIndex: number, endColumnIndex: number) {
  return { sheetId, startRowIndex: row, endRowIndex: row + 1, startColumnIndex, endColumnIndex };
}

function update(sheetId: number, rowIndex: number, columnIndex: number, values: object[]) {
  return { updateCells: {
    start: { sheetId, rowIndex, columnIndex }, fields: 'userEnteredValue', rows: [{ values }]
  } };
}

export function requestsFor(snapshot: ReturnType<typeof parseTabs>, sheets: Sheets, changes: Change[]) {
  const requests: object[] = [];
  const next = { ...snapshot.next };
  const tabs = { ...sheets };
  const width = headers.length - 1;

  function destination(tab: Tab) {
    if (!tabs[tab]) {
      const sheetId = crypto.getRandomValues(new Uint32Array(1))[0] % 2_000_000_000;
      const properties = {
        sheetId, title: 'Trash', gridProperties: { rowCount: 1000, columnCount: headers.length, frozenRowCount: 1 }
      };
      tabs.Trash = properties;
      requests.push({ addSheet: { properties } },
        update(sheetId, 0, 0, headers.map(stringValue => ({ userEnteredValue: { stringValue } }))));
    }
    const { sheetId, gridProperties } = tabs[tab]!;
    const index = next[tab]++;
    if (index >= gridProperties.rowCount) {
      requests.push({ appendDimension: { sheetId, dimension: 'ROWS', length: 250 } });
    }
    return { sheetId, index };
  }

  for (const change of changes) {
    if (change.kind === 'add') {
      const { sheetId, index } = destination('Library');
      // Keep the template formatting and dropdown rules, never copy another release's values.
      for (const pasteType of ['PASTE_FORMAT', 'PASTE_DATA_VALIDATION']) {
        requests.push({ copyPaste: {
          source: range(sheetId, 1, 0, width), destination: range(sheetId, index, 0, width), pasteType
        } });
      }
      requests.push(update(sheetId, index, 0, newRow(change.record, index + 1)));
      continue;
    }
    const { tab, index } = snapshot.locations.get(change.before.id)!;
    const sourceId = tabs[tab]!.sheetId;
    if (change.kind === 'replace') {
      if (change.before.deletedAt === change.record.deletedAt) {
        for (const { column, cell } of changedCells(change.before, change.record)) {
          requests.push(update(sourceId, index, column, [cell]));
        }
        continue;
      }
      const target = destination(change.record.deletedAt ? 'Trash' : 'Library');
      // Copy the live cells atomically, retaining formatting, formulas and recent enrichment.
      requests.push({ copyPaste: {
        source: range(sourceId, index, 0, width),
        destination: range(target.sheetId, target.index, 0, width), pasteType: 'PASTE_NORMAL'
      } });
      if (change.record.deletedAt) {
        requests.push(update(target.sheetId, target.index, width, [
          { userEnteredValue: { stringValue: change.record.deletedAt } }
        ]));
      }
    }
    // Leave other columns, row positions and formatting undisturbed.
    requests.push({ repeatCell: {
      range: range(sourceId, index, 0, tab === 'Library' ? width : width + 1),
      cell: {}, fields: 'userEnteredValue'
    } });
  }
  return requests;
}
