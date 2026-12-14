import { readFile } from 'node:fs/promises';
import { MUSICBRAINZ_CONTACT } from '$app/env/private';
import { z } from 'zod';
import type { MetadataProvider } from '../../music/metadata.ts';
import type { ReleaseData } from '../../music/release.ts';
import { MusicBrainz } from './musicbrainz.ts';
import { cachedJson, digest, writeAtomic } from '../cache.ts';

export const provider: MetadataProvider = new MusicBrainz(MUSICBRAINZ_CONTACT || 'https://github.com/oktijn');

const cachedMatch = z.object({ until: z.number(), groupId: z.uuid().nullable() });

type Lookup = {
  row: ReleaseData;
  resolve: (value: string | null) => void;
  reject: (error: unknown) => void;
};

const waiting: Lookup[] = [];
const resolving = new Map<string, Promise<string | null>>();

// Combine concurrent thumbnail misses so one shelf does not require dozens of searches.
function identify(row: ReleaseData) {
  return new Promise<string | null>((resolve, reject) => {
    waiting.push({ row, resolve, reject });
    if (waiting.length % 5 !== 1) return;
    setTimeout(async () => {
      const batch = waiting.splice(0, 5);
      try {
        const ids = await provider.identify(batch.map(item => item.row));
        batch.forEach((item, index) => item.resolve(ids[index]));
      } catch (error) {
        batch.forEach(item => item.reject(error));
      }
    }, 100);
  });
}

const loading = new Map<string, ReturnType<MetadataProvider['tracks']>>();
export async function tracklist(row: ReleaseData) {
  const group = row.releaseId ? null : await coverMatch(row);
  if (!row.releaseId && !group) return null;
  const file = '.cache/tracks/' + digest(JSON.stringify([row.releaseId, group])) + '.json';
  const pending = loading.get(file);
  if (pending) return pending;
  const task = cachedJson(file, () => provider.tracks(group, row.releaseId))
    .finally(() => loading.delete(file));
  loading.set(file, task);
  return task;
}

export async function coverMatch(row: ReleaseData, allowStaleMiss=false) {
  if (row.groupId) return row.groupId;
  if (!row.artist || !row.title) return null;
  const key = [row.artist, row.title, row.year, row.type];
  const file = '.cache/covers/' + digest(JSON.stringify(key)) + '.json';
  let recentMiss=false;
  try {
    const entry = cachedMatch.parse(JSON.parse(await readFile(file, 'utf8')));
    if (entry.until > Date.now()) return entry.groupId;
    recentMiss=allowStaleMiss && !entry.groupId && entry.until > Date.now()-86_400_000;
  } catch {
    // Missing or outdated cache entries can be rebuilt.
  }
  const existing = resolving.get(file);
  if (existing) return recentMiss?null:existing;
  const task = identify(row).then(async groupId => {
    const until = Date.now() + (groupId ? 30 : 1) * 86_400_000;
    await writeAtomic(file, JSON.stringify({ until, groupId })).catch(() => {});
    return groupId;
  }).finally(() => resolving.delete(file));
  resolving.set(file, task);
  // A recently expired negative match remains a useful fallback while thumbnails refresh.
  // Never apply it to a tracklist or extend the persisted deadline after a provider failure.
  if(recentMiss){
    void task.catch(()=>console.warn('Artwork match refresh unavailable. Retrying after cooldown.'));
    return null;
  }
  return task;
}
