import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { fields, incomplete, missing } from '../src/lib/music/completion.ts';
import { SheetsRepository } from '../src/lib/server/sheets/repository.ts';
import { ArtworkStorage } from '../src/lib/server/artwork/storage.ts';
import { exclusive } from '../src/lib/server/coordination.ts';
import { digest, writeAtomic } from '../src/lib/server/cache.ts';
import { lookup } from '../src/lib/server/enrichment/lookup.ts';
import { commitBatch, delay, type Candidate } from '../src/lib/server/enrichment/plan.ts';

const { values } = parseArgs({ options: {
  'dry-run': { type: 'boolean' }, apply: { type: 'boolean' }, limit: { type: 'string', default: '12' }
} });
const limit = Number(values.limit);
const apply = values.apply && !values['dry-run'];
const path = '.local/enrichment.json';
type History = Record<string, { fingerprint: string; attempts: number; tried: number; retry: number; issues: string[]; found: string[] }>;

async function run() {
  const key = process.env.GOOGLE_APPLICATION_CREDENTIALS, id = process.env.GOOGLE_SHEETS_ID;
  if (!key || !id || !Number.isSafeInteger(limit) || limit < 1) throw new Error('Configuration');
  const db = new SheetsRepository(key, id);
  const rows = incomplete(await db.read());
  const versions = await new ArtworkStorage(process.env.ARTWORK_DIR || '.local/artwork').versions(rows);
  const history: History = JSON.parse(await readFile(path, 'utf8').catch(error => {
    if (error.code === 'ENOENT') return '{}';
    throw error;
  }));
  let checked = 0, proposed = 0, written = 0, unresolved = 0, skipped = 0;
  const batch: Candidate[] = [];
  async function flush() {
    if (!apply) return;
    if (batch.length) written += await commitBatch(db, batch.splice(0));
    await writeAtomic(path, JSON.stringify(history));
  }
  console.log(apply ? 'Apply' : 'Dry run', 'incomplete releases', rows.length);
  for (const row of rows) {
    if (checked >= limit) break;
    const local = versions[row.id].startsWith('local-');
    const pending = fields.filter(f => missing(row, f) && !(f === 'artwork' && local));
    if (!pending.length) continue;
    const key = digest(row.id);
    const fingerprint = digest(JSON.stringify([row,local,Boolean(process.env.DISCOGS_DATA_DIR)]));
    const previous = history[key];
    const same = previous?.fingerprint === fingerprint;
    if (same && previous.retry > Date.now()) { skipped++; continue; }
    const { patch, issues } = await lookup(row, local);
    const found = Object.keys(patch);
    const left = pending.filter(f => !found.includes(f));
    if (found.length) batch.push({ original: row, patch });
    checked++;
    proposed += found.length;
    unresolved += left.length;
    const attempts = same ? previous.attempts + 1 : 1;
    history[key] = { fingerprint, attempts, tried: Date.now(), retry: Date.now() + delay(attempts), issues, found };
    console.log(key.slice(0,8), row.status, 'found', found.join(',') || '-', 'unresolved', left.join(',') || '-', issues.join(','));
    if (checked % 5 === 0) await flush();
  }
  await flush();
  console.log({ checked, skipped, proposed, written, unresolved, dryRun: !apply });
}

try { await exclusive('enrichment', run, 0); }
catch (error) {
  console.error(error instanceof Error && error.message.startsWith('Already running:') ? error.message :
    'Enrichment stopped. Check configuration, locks and Sheets access. Re-read the library before retrying.');
  process.exitCode = 1;
}
