import { JWT } from 'google-auth-library';
import { exclusive } from '../coordination.ts';
import { z } from 'zod';
import { LibraryError, type MusicRepository } from '../library.ts';
import { parseTabs } from './mapping.ts';
import { requestsFor, type Sheets } from './requests.ts';

const metadataSchema = z.object({
  sheets: z.array(z.object({ properties: z.object({
    sheetId: z.int(), title: z.string(), gridProperties: z.object({ rowCount: z.int() })
  }) }))
});

const valuesSchema = z.object({
  valueRanges: z.array(z.object({
    values: z.array(z.array(z.union([z.number(), z.string(), z.boolean()]))).default([])
  }))
});

export class SheetsRepository implements MusicRepository {
  private client: JWT;
  private base: string;
  private queue = Promise.resolve();
  private tabs?: Sheets;

  constructor(keyFile: string, id: string) {
    this.client = new JWT({ keyFile, scopes: ['https://www.googleapis.com/auth/spreadsheets'] });
    this.base = 'https://sheets.googleapis.com/v4/spreadsheets/' + encodeURIComponent(id);
  }

  private async request(path: string, requests?: object[]) {
    try {
      const response = await this.client.request<unknown>({
        url: this.base + path, method: requests ? 'POST' : 'GET',
        data: requests ? { requests } : undefined,
        retry: false, signal: AbortSignal.timeout(15_000)
      });
      return response.data;
    } catch {
      this.tabs = undefined;
      // Google errors may include authorization headers or credentials.
      throw new LibraryError(requests
        ? 'Could not verify the write. Refresh the archive before retrying.'
        : 'Cannot read Google Sheets. Check the connection, credentials and spreadsheet access.', 503);
    }
  }

  private async metadata() {
    const data = await this.request('?fields=sheets(properties(sheetId,title,gridProperties(rowCount)))');
    const tabs = metadataSchema.parse(data).sheets.map(s => s.properties);
    const Library = tabs.find(tab => tab.title === 'Library');
    if (!Library) throw new LibraryError('The Library tab is missing.', 422);
    return { Library, Trash: tabs.find(tab => tab.title === 'Trash') };
  }

  private async snapshot(fresh = false) {
    if (fresh || !this.tabs) this.tabs = await this.metadata();
    const tabs = this.tabs;
    const query = new URLSearchParams({ valueRenderOption: 'UNFORMATTED_VALUE', ranges: 'Library!A:U' });
    if (tabs.Trash) query.append('ranges', 'Trash!A:U');
    const data = valuesSchema.parse(await this.request('/values:batchGet?' + query));
    const [library, trash] = data.valueRanges;
    return { ...parseTabs(library.values, tabs.Trash ? trash?.values ?? [] : undefined), tabs };
  }

  async read() {
    return (await this.snapshot()).records;
  }

  change(decide: Parameters<MusicRepository['change']>[0]) {
    const operation = this.queue.then(() => exclusive('sheet-write', async () => {
      const snapshot = await this.snapshot(true);
      const requests = requestsFor(snapshot, snapshot.tabs, decide(snapshot.records));
      if (requests.length) {
        await this.request(':batchUpdate', requests);
        this.tabs = undefined;
      }
    }));
    this.queue = operation.catch(() => {});
    return operation;
  }
}
