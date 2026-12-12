import { readFile } from 'node:fs/promises';
import { ARTWORK_DIR } from '$app/env/private';
import { digest, writeAtomic } from '../cache.ts';
import { coverMatch } from '../metadata/index.ts';
import { coverUrl } from '../../music/metadata.ts';
import type { Release } from '../../music/release.ts';
import { ArtworkStorage, encode } from './storage.ts';
import { download, trustedSource } from './fetch.ts';

export const artwork = new ArtworkStorage(ARTWORK_DIR || '.local/artwork');
const pending = new Map<string, Promise<Buffer | null>>();

function imageFile(id: string, version: string, large: boolean) {
  return '.cache/images/' + digest([id, version, large].join('/')) + '.webp';
}

async function resolve(row: Release, version: string, large: boolean) {
  const size = large ? 1200 : 250;
  if (!large) {
    const full = await readFile(imageFile(row.id, version, true)).catch(() => null);
    if (full) return encode(full, size);
  }
  if (version.startsWith('local-')) return encode(await artwork.read(row.id), size);
  const candidates = new Set<string>();
  if (row.artwork && trustedSource(new URL(row.artwork))) candidates.add(row.artwork);
  if (row.releaseId) candidates.add('https://coverartarchive.org/release/' + row.releaseId + '/front');
  async function attempt(source: string) {
    try {
      return await encode(await download(source, size), size);
    } catch {
      return null;
    }
  }
  for (const source of candidates) {
    const result = await attempt(source);
    if (result) return result;
  }
  const group = await coverMatch(row);
  if (group && !candidates.has(coverUrl(group))) return attempt(coverUrl(group));
  return null;
}

export async function cover(row: Release, version: string, large: boolean) {
  const file = imageFile(row.id, version, large);
  const hit = await readFile(file).catch(() => null);
  if (hit) return hit;
  const running = pending.get(file);
  if (running) return running;
  const task = resolve(row, version, large).then(async bytes => {
    if (bytes) await writeAtomic(file, bytes).catch(() => {});
    return bytes;
  }).finally(() => pending.delete(file));
  pending.set(file, task);
  return task;
}
