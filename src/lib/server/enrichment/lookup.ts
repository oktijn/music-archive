import { z } from 'zod';
import { readFile } from 'node:fs/promises';
import { digest } from '../cache.ts';
import { coverUrl } from '../../music/metadata.ts';
import { normalize, type Release } from '../../music/release.ts';
import type { Proposal } from '../../music/completion.ts';
import { MusicBrainz } from '../metadata/musicbrainz.ts';
import { albumGenres } from '../metadata/statsfm.ts';
import { download } from '../artwork/fetch.ts';
import { encode } from '../artwork/storage.ts';
import { matchesGroup, plan, classify } from './plan.ts';

const brainz = new MusicBrainz(process.env.MUSICBRAINZ_CONTACT || 'https://github.com/oktijn');

// Only accept a private extract of open catalogue data, never API images or credentials.
async function discogs(row: Release, directory: string): Promise<Proposal> {
  if (!row.discogsId) return {};
  const raw = await readFile(directory + '/' + row.discogsId + '.json', 'utf8');
  const r = z.object({
    id: z.int(), title: z.string(), artist: z.string(), labels: z.array(z.string()),
    genres: z.array(z.string()), styles: z.array(z.string())
  }).parse(JSON.parse(raw));
  if (String(r.id) !== row.discogsId || normalize(r.title) !== normalize(row.title) ||
    normalize(r.artist) !== normalize(row.artist)) return {};
  return { styles: r.styles, genres: r.genres, labels: r.labels };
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
  const directory = process.env.DISCOGS_DATA_DIR;
  const issues: string[] = [];
  if (!normalize(row.artist) || !normalize(row.title)) return { patch: {}, issues: ['identity'] };
  if (directory && row.discogsId && (!row.genres.length || !row.styles.length || !row.labels.length)) {
    Object.assign(result, await discogs(row, directory).catch(() => { issues.push('discogs'); return {}; }));
  }
  try {
    const id = await knownGroup(row);
    if (id) {
      const group = await brainz.group(id);
      if (id === group.groupId && matchesGroup(row, group)) {
        result.groupId = id;
        result.year = group.year;
        result.type = group.type;
        const tags = classify(group.genres);
        if (!result.genres?.length) result.genres = tags.genres;
        if (!result.styles?.length) result.styles = tags.styles;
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
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    issues.push(/^MusicBrainz HTTP \d{3}$/.test(message) ? message :
      message === 'Provider cooling down' ? 'cooldown' : 'musicbrainz');
  }
  if (user && !row.genres.length && !result.genres?.length) {
    result.genres = await albumGenres(user, row).catch(() => { issues.push('statsfm'); return []; });
  }
  return { patch: plan(row, result), issues };
}
