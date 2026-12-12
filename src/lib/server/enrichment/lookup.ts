import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { digest } from '../cache.ts';
import { coverUrl } from '../../music/metadata.ts';
import { normalize, type Release } from '../../music/release.ts';
import type { Proposal } from '../../music/completion.ts';
import { MusicBrainz } from '../metadata/musicbrainz.ts';
import { albumGenres } from '../metadata/statsfm.ts';
import { reserveSlot } from '../coordination.ts';
import { download } from '../artwork/fetch.ts';
import { encode } from '../artwork/storage.ts';
import { matchesGroup, plan } from './plan.ts';

const brainz = new MusicBrainz(process.env.MUSICBRAINZ_CONTACT || 'https://github.com/oktijn');

async function discogs(row: Release, token: string): Promise<Proposal> {
  if (!row.discogsId) return {};
  await reserveSlot('discogs', 2000);
  const response = await fetch('https://api.discogs.com/releases/' + row.discogsId, {
    redirect: 'error', signal: AbortSignal.timeout(10000),
    headers: { Authorization: 'Discogs token=' + token, 'User-Agent': 'MusicArchive/0.3 +https://github.com/oktijn/music-archive' }
  });
  if (response.status === 429) await reserveSlot('discogs', 60000, true);
  if (!response.ok) throw new Error('Discogs unavailable');
  const names = z.array(z.object({ name: z.string() }));
  const r = z.object({
    id: z.int(), title: z.string(), artists: names, labels: names,
    genres: z.array(z.string()).optional(), styles: z.array(z.string()).optional()
  }).parse(await response.json());
  if (String(r.id) !== row.discogsId || normalize(r.title) !== normalize(row.title) ||
    normalize(r.artists.map(a => a.name).join(' ')) !== normalize(row.artist)) return {};
  return { styles: r.styles, genres: r.genres, labels: r.labels.map(l => l.name) };
}

async function knownGroup(row: Release) {
  if (row.groupId) return row.groupId;
  const hash = digest(JSON.stringify([row.artist, row.title, row.year, row.type]));
  try {
    const hit = JSON.parse(await readFile('.cache/covers/' + hash + '.json', 'utf8'));
    if (hit.until > Date.now() && hit.groupId) return z.uuid().parse(hit.groupId);
  } catch { /* Re-identify on a cache miss. */ }
  return (await brainz.identify([row]))[0];
}

export async function lookup(row: Release, localCover: boolean) {
  const result: Proposal = {};
  const user = process.env.STATSFM_USERNAME;
  const token = process.env.DISCOGS_TOKEN;
  const issues: string[] = [];
  if (!normalize(row.artist) || !normalize(row.title)) return { patch: {}, issues: ['identity'] };
  if (token && row.discogsId && (!row.genres.length || !row.styles.length || !row.labels.length)) {
    Object.assign(result, await discogs(row, token).catch(() => { issues.push('discogs'); return {}; }));
  }
  try {
    const id = await knownGroup(row);
    if (id) {
      const group = await brainz.group(id);
      if (id === group.groupId && matchesGroup(row, group)) {
        result.groupId = id;
        result.year = group.year;
        result.type = group.type;
        if (!result.genres?.length) result.genres = group.genres.slice(0, 6);
        if (!row.labels.length && !result.labels?.length && row.releaseId) {
          result.labels = await brainz.labels(row.releaseId, id);
        }
        if (!row.artwork && !localCover) {
          const url = coverUrl(id);
          try {
            await encode(await download(url, 250), 250);
            result.artwork = url;
          } catch { issues.push('cover'); }
        }
      } else issues.push('identity');
    } else issues.push('no-match');
  } catch { issues.push('musicbrainz'); }
  if (user && !row.genres.length && !result.genres?.length) {
    result.genres = await albumGenres(user, row).catch(() => { issues.push('statsfm'); return []; });
  }
  return { patch: plan(row, result), issues };
}
