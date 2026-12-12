import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { weeks, zone, type Listening } from '../../music/listening.ts';
import { normalize, type Release } from '../../music/release.ts';
import { digest, writeAtomic } from '../cache.ts';
import { reserveSlot } from '../coordination.ts';

const ms = z.number().nonnegative();
const named = z.object({ name: z.string().min(1) });
const album = named.extend({ id: z.int(), image: z.url({ protocol: /^https$/ }).nullish() });
const history = z.object({ items: z.array(z.object({
  endTime: z.iso.datetime({ offset: true }),
  track: named.extend({ id: z.int(), artists: z.array(named), albums: z.array(album) })
})) });

export function recent(raw: unknown) {
  return history.parse(raw).items.map(({ track, endTime }) => ({
    time: endTime, title: track.name, artist: track.artists.map(a => a.name).join(', '),
    trackId: track.id, album: track.albums[0]?.name ?? null,
    albumId: track.albums[0]?.id ?? null, cover: track.albums[0]?.image ?? null
  }));
}

export function daily(raw: unknown, now: number) {
  const data = z.object({ items: z.object({ days: z.record(z.string(), z.object({ durationMs: ms })) }) }).parse(raw);
  const { dates, today } = weeks(now);
  const byTime = new Map(Object.entries(data.items.days).map(([key, day]) => [Date.parse(key), day.durationMs]));
  const expected = dates.slice(0, today + 8);
  if (expected.length !== byTime.size || expected.some(d => !byTime.has(d))) throw new Error('Unexpected date window');
  return expected.map(d => byTime.get(d)!);
}

export function ranked(raw: unknown) {
  const tags = z.object({ items: z.array(z.object({ genre: z.object({ tag: z.string().min(1) }), playedMs: ms })) });
  return tags.parse(raw).items.map(r => ({ tag: r.genre.tag, ms: r.playedMs }))
    .filter(r => r.ms > 0).sort((a,b) => b.ms - a.ms).slice(0,6);
}

async function get(path: string): Promise<unknown> {
  await reserveSlot('statsfm', 1300);
  const response = await fetch('https://api.stats.fm/api/v1/' + path, {
    signal: AbortSignal.timeout(9000), headers: { Accept: 'application/json' }, redirect: 'error'
  });
  if (response.status === 429) {
    await reserveSlot('statsfm', (Number(response.headers.get('retry-after')) || 300) * 1000, true);
  }
  if (!response.ok) throw new Error('Listening service unavailable');
  return response.json();
}

function file(user: string) { return '.cache/listening/' + digest(user) + '.json'; }
async function saved(user: string): Promise<Listening | null> {
  try { return JSON.parse(await readFile(file(user), 'utf8')); }
  catch { return null; }
}

const requests = new Map<string, Promise<Listening>>();
export function listening(user: string) {
  const pending = requests.get(user);
  if (pending) return pending;
  const job = refresh(user).finally(() => requests.delete(user));
  requests.set(user, job);
  return job;
}

async function refresh(user: string): Promise<Listening> {
  const now = Date.now();
  const { dates, today, start } = weeks(now);
  const old = await saved(user);
  const same = old?.start === start && old.today === today;
  if (same && now - old.checkedAt < 300_000) return old;
  const base = 'users/' + encodeURIComponent(user) + '/';
  const query = (after: number) => '?after=' + after + '&before=' + now;
  const [days, genres, plays] = await Promise.allSettled([
    get(base + 'streams/stats/per-day' + query(dates[0]) + '&timeZone=' + encodeURIComponent(zone)).then(raw => daily(raw, now)),
    get(base + 'top/genres' + query(start)).then(ranked),
    get(base + 'streams/recent').then(recent)
  ]);
  const result: Listening = {
    start, today, checkedAt: now,
    days: days.status === 'fulfilled' ? days.value : same ? old.days : null,
    genres: genres.status === 'fulfilled' ? genres.value : same ? old.genres : null,
    recent: plays.status === 'fulfilled' ? plays.value : old?.recent ?? null,
    stale: [days, genres, plays].some(value => value.status === 'rejected')
  };
  await writeAtomic(file(user), JSON.stringify(result)).catch(() => {});
  return result;
}

// A streaming album is useful for tags but cannot establish a physical pressing.
const cataloguePlays = new Map<string, { until: number; data: Promise<ReturnType<typeof recent>> }>();
async function forMatching(user: string) {
  const cached = await saved(user);
  if (cached?.recent && cached.checkedAt > Date.now() - 3_600_000) return cached.recent;
  const existing = cataloguePlays.get(user);
  if (existing && existing.until > Date.now()) return existing.data;
  const data = get('users/' + encodeURIComponent(user) + '/streams/recent').then(recent);
  cataloguePlays.set(user, { data, until:Date.now()+3_600_000 });
  return data;
}

export async function albumGenres(user: string, row: Release) {
  const plays = await forMatching(user);
  const ids = new Set(plays.filter(p => p.albumId && p.album && normalize(p.album) === normalize(row.title)
    && normalize(p.artist) === normalize(row.artist)).map(p => p.albumId));
  if (ids.size !== 1) return [];
  const id = [...ids][0];
  const result = z.object({ item: album.extend({ artists: z.array(named), genres: z.array(z.string()) }) })
    .parse(await get('albums/' + id)).item;
  return result.id === id && normalize(result.name) === normalize(row.title) &&
    normalize(result.artists.map(a => a.name).join(', ')) === normalize(row.artist) ? result.genres : [];
}
