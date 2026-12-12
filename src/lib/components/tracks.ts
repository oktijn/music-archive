import type { Release } from '../music/release.ts';
import type { Tracklist } from '../music/tracks.ts';

const requests = new Map<string, { expires: number; result: Promise<Tracklist | null> }>();
let warming = false;
export function getTracks(row: Release) {
  const key = JSON.stringify([row.id,row.releaseId,row.groupId,row.artist,row.title,row.year,row.type]);
  const cached = requests.get(key);
  if (cached && cached.expires > Date.now()) return cached.result;
  const result = fetch('/api/tracks?' + new URLSearchParams({ id: row.id })).then(async r => {
    if (!r.ok) throw new Error('Unavailable');
    return await r.json() as Tracklist | null;
  }).catch(error => { requests.delete(key); throw error; });
  if (requests.size >= 64) requests.delete(requests.keys().next().value!);
  requests.set(key, { result, expires: Date.now() + 900_000 });
  return result;
}

export async function prefetch(row: Release) {
  if (warming) return;
  warming = true;
  try { await getTracks(row); }
  catch { /* The full dialog offers a retry. */ }
  finally { warming = false; }
}
