import { setTimeout as sleep } from 'node:timers/promises';
import { parseArgs } from 'node:util';
import { incomplete } from '../src/lib/music/completion.ts';
import { pool } from '../src/lib/server/db.ts';
import { PostgresRepository } from '../src/lib/server/postgres.ts';
import { exclusive } from '../src/lib/server/coordination.ts';
import { digest } from '../src/lib/server/cache.ts';
import { lookup } from '../src/lib/server/enrichment/lookup.ts';
import { actionable, commitBatch, delay, type Candidate } from '../src/lib/server/enrichment/plan.ts';

const { values } = parseArgs({ options: {
  watch: { type:'boolean' },
  'retry-transient': { type: 'boolean' }, 'dry-run': { type: 'boolean' }, apply: { type: 'boolean' }, limit: { type: 'string', default: '12' }
} });
const limit = Number(values.limit);
const apply = values.apply && !values['dry-run'];
type History = Record<string, { fingerprint: string; attempts: number; tried: number; retry: number; issues: string[]; found: string[] }>;

const stop = new AbortController();
if (values.watch) {
  const requestStop = () => stop.abort();
  process.once('SIGINT', requestStop);
  process.once('SIGTERM', requestStop);
}

async function run() {
  if(!process.env.DATABASE_URL || !Number.isSafeInteger(limit)||limit<1) throw Error('Configuration');
  const accounts=(await pool.query('select id,stats_user from profiles order by id')).rows;
  let left=limit;
  for(const status of ['Owned','Wishlist']) for(const account of accounts){
    if(left<=0 || stop.signal.aborted) return;
    left-=await processLibrary(account.id,account.stats_user,status,left);
  }
}
async function processLibrary(owner:string,user:string|null,status:string,remaining:number) {
  const db=new PostgresRepository(owner);
  const rows=incomplete(await db.read()).filter(row=>row.status===status);
  if(!rows.length) return 0;
  const state=(await pool.query('select id,cover_version,enrichment from entries where owner=$1',[owner])).rows;
  const versions=new Map(state.map(r=>[r.id,r.cover_version]));
  const history:History=Object.fromEntries(state.filter(r=>r.enrichment).map(r=>[digest(r.id),r.enrichment]));
  let checked = 0, proposed = 0, written = 0, unresolved = 0, skipped = 0;
  const discogs = Boolean(process.env.DISCOGS_DATA_DIR);
  const fingerprint = (row: Candidate['original'], local: boolean) => digest(JSON.stringify([row,local,discogs]));
  const queue = rows.flatMap(row => {
    const local = Boolean(versions.get(row.id));
    const pending = actionable(row, local, discogs);
    if (!pending.length) return [];
    const key = digest(row.id);
    const previous = history[key];
    const same = previous?.fingerprint === fingerprint(row, local);
    const retryTransient = values['retry-transient'] && previous?.tried < Date.now() - 120_000
      && previous.issues.some(issue => ['MusicBrainz HTTP 503','MusicBrainz HTTP 429','cooldown','musicbrainz','statsfm'].includes(issue));
    if (same && !retryTransient && previous.retry > Date.now()) { skipped++; return []; }
    return [{ row, local, pending, key, attempts: same ? previous.attempts + 1 : 1 }];
  }).slice(0, remaining);
  console.log(apply ? 'Apply' : 'Dry run', 'eligible releases', queue.length);
  // Overlap slow image transfers. Provider start times still share the web server's rate limiter.
  for (let i = 0; i < queue.length && !stop.signal.aborted; i += 4) {
    const batch: Candidate[] = [];
    const results = await Promise.all(queue.slice(i, i + 4).map(async job =>
      ({ ...job, ...await lookup(job.row, job.local,user) })));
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
      for(const {row,key} of queue.slice(i,i+4)) await pool.query(
        'update entries set enrichment=$1 where id=$2 and owner=$3',[history[key],row.id,owner]);
      console.log('Verified fields so far', written);
    }
  }
  if(checked || skipped) console.log({ checked, skipped, proposed, written, unresolved, dryRun: !apply });
  return checked;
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
    'Enrichment stopped. Check configuration, locks and PostgreSQL access. Re-read the library before retrying.');
  process.exitCode = 1;
} finally {await pool.end()}
