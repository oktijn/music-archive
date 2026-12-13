import { readFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { incomplete } from '../src/lib/music/completion.ts';
import { SheetsRepository } from '../src/lib/server/sheets/repository.ts';
import { ArtworkStorage } from '../src/lib/server/artwork/storage.ts';
import { exclusive } from '../src/lib/server/coordination.ts';
import { digest, writeAtomic } from '../src/lib/server/cache.ts';
import { lookup } from '../src/lib/server/enrichment/lookup.ts';
import { actionable, commitBatch, delay, type Candidate } from '../src/lib/server/enrichment/plan.ts';

const { values } = parseArgs({ options: {
  watch: { type:'boolean' },
  'retry-transient': { type: 'boolean' }, 'dry-run': { type: 'boolean' }, apply: { type: 'boolean' }, limit: { type: 'string', default: '12' }
} });
const limit = Number(values.limit);
const apply = values.apply && !values['dry-run'];
const path = '.local/enrichment.json';
type History = Record<string, { fingerprint: string; attempts: number; tried: number; retry: number; issues: string[]; found: string[] }>;

const stop = new AbortController();
if (values.watch) {
  const requestStop = () => stop.abort();
  process.once('SIGINT', requestStop);
  process.once('SIGTERM', requestStop);
}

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
  const discogs = Boolean(process.env.DISCOGS_DATA_DIR);
  const fingerprint = (row: Candidate['original'], local: boolean) => digest(JSON.stringify([row,local,discogs]));
  const queue = rows.flatMap(row => {
    const local = versions[row.id].startsWith('local-');
    const pending = actionable(row, local, discogs);
    if (!pending.length) return [];
    const key = digest(row.id);
    const previous = history[key];
    const same = previous?.fingerprint === fingerprint(row, local);
    const retryTransient = values['retry-transient'] && previous?.tried < Date.now() - 120_000
      && previous.issues.some(issue => ['MusicBrainz HTTP 503','MusicBrainz HTTP 429','cooldown','musicbrainz','statsfm'].includes(issue));
    if (same && !retryTransient && previous.retry > Date.now()) { skipped++; return []; }
    return [{ row, local, pending, key, attempts: same ? previous.attempts + 1 : 1 }];
  }).slice(0, limit);
  console.log(apply ? 'Apply' : 'Dry run', 'eligible releases', queue.length);
  // Overlap slow image transfers. Provider start times still share the web server's rate limiter.
  for (let i = 0; i < queue.length && !stop.signal.aborted; i += 4) {
    const batch: Candidate[] = [];
    const results = await Promise.all(queue.slice(i, i + 4).map(async job =>
      ({ ...job, ...await lookup(job.row, job.local) })));
    for (const { row, local, key, pending, attempts, patch, issues } of results) {
      const found = Object.keys(patch);
      const left = pending.filter(f => !found.includes(f));
      if (found.length) batch.push({ original: row, patch });
      checked++;
      proposed += found.length;
      unresolved += left.length;
      history[key] = { fingerprint: fingerprint({ ...row, ...patch }, local), attempts,
        tried: Date.now(), retry: Date.now() + delay(attempts), issues, found };
      console.log(key.slice(0,8), row.status, 'found', found.join(',') || '-', 'unresolved', left.join(',') || '-', issues.join(','));
    }
    if (apply) {
      if (batch.length) written += await commitBatch(db, batch);
      await writeAtomic(path, JSON.stringify(history));
      console.log('Verified fields so far', written);
    }
  }
  console.log({ checked, skipped, proposed, written, unresolved, dryRun: !apply });
}

try {
  do {
    await exclusive('enrichment', run, 0);
    if (!values.watch || stop.signal.aborted) break;
    console.log('Waiting one hour until the next pass. Press Ctrl+C to stop.');
    await sleep(3_600_000, undefined, {signal:stop.signal}).catch(error => {
      if (!stop.signal.aborted) throw error;
    });
  } while (!stop.signal.aborted);
}
catch (error) {
  console.error(error instanceof Error && error.message.startsWith('Already running:') ? error.message :
    'Enrichment stopped. Check configuration, locks and Sheets access. Re-read the library before retrying.');
  process.exitCode = 1;
}
