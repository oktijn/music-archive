import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { weeks, zone, type Listening, type Issue, type Reading } from '../../music/listening.ts';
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

class WindowMismatch extends Error {}
class ProviderFailure extends Error {
  issue: Issue;
  constructor(issue: Issue) { super(issue); this.issue = issue; }
}

export function failure(error: unknown): Issue {
  if (error instanceof ProviderFailure) return error.issue;
  if (error instanceof z.ZodError || error instanceof WindowMismatch || error instanceof SyntaxError) return 'invalid';
  if (error instanceof Error && error.message === 'Provider cooling down') return 'rate';
  return 'unexpected';
}

function buckets(raw: unknown, now: number) {
  const data = z.object({ items: z.object({ days: z.record(z.string(), z.object({ durationMs: ms })) }) }).parse(raw);
  const { dates, today } = weeks(now);
  const byTime = new Map(Object.entries(data.items.days).map(([key, day]) => [Date.parse(key), day.durationMs]));
  const expected = dates.slice(0, today + 8);
  if (Object.keys(data.items.days).length !== byTime.size ||
      [...byTime.keys()].some(d => !expected.includes(d))) throw new WindowMismatch();
  return expected.map(d => byTime.get(d));
}

export function daily(raw: unknown, now: number) {
  const values = buckets(raw, now);
  if (values.some(d => d === undefined)) throw new WindowMismatch();
  return values.map(d => d!);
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
  }).catch(() => { throw new ProviderFailure('unavailable'); });
  if (response.status === 429) {
    const retry = response.headers.get('retry-after') || '';
    const delay = Number(retry) * 1000 || Date.parse(retry) - Date.now() || 300_000;
    await reserveSlot('statsfm', Math.max(1300, delay), true);
    throw new ProviderFailure('rate');
  }
  if (!response.ok) throw new ProviderFailure(response.status >= 500 || response.status === 404 ? 'unavailable' : 'unexpected');
  return response.json();
}

// The per-day endpoint can omit silent days. Confirm gaps with one independent
// aggregate over the same interval. Never extrapolate from the recent feed.
export async function activity(raw: unknown, now: number, aggregate: (after: number) => Promise<unknown>) {
  const values = buckets(raw, now);
  const missing = values.filter(v => v === undefined).length;
  if (!missing) return values.map(v => v!);
  const { dates, today } = weeks(now);
  const partialOnly = missing === 1 && values.at(-1) === undefined;
  const start = dates[partialOnly ? today + 7 : 0];
  const response = await aggregate(start);
  const total = z.object({items:z.object({durationMs:ms})}).parse(response).items.durationMs;
  if (total > now - start + 3_600_000) throw new WindowMismatch();
  const known = values.reduce<number>((sum,d) => sum + (d ?? 0), 0);
  if (!partialOnly && known !== total) throw new WindowMismatch();
  return values.map(v => v ?? (partialOnly ? total : 0));
}

function file(user: string) { return '.cache/listening/v2-' + digest(user) + '.json'; }
async function saved(user: string): Promise<Listening | null> {
  try {
    const data = JSON.parse(await readFile(file(user), 'utf8'));
    if (!data?.observed || !data.issues || !Number.isFinite(data.checkedAt)) return null;
    return data;
  }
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
  if (same && now - old.checkedAt < (Object.keys(old.issues).length ? 60_000 : 300_000)) return old;
  const base = 'users/' + encodeURIComponent(user) + '/';
  const query = (after: number) => '?after=' + after + '&before=' + now;
  const issues: Listening['issues'] = {};
  const observed: Listening['observed'] = { ...old?.observed };
  async function reading<K extends Reading>(key: K, load: () => Promise<NonNullable<Listening[K]>>) {
    const cached = same || key === 'recent' ? old?.[key] : null;
    if (cached && now - (observed[key] ?? 0) < 300_000) return cached;
    try {
      const value = await load();
      observed[key] = now;
      return value;
    } catch (error) {
      issues[key] = failure(error);
      console.warn('Stats.fm', key, issues[key]);
      if (!cached) delete observed[key];
      return cached ?? null;
    }
  }
  const [days, genres, plays] = await Promise.all([
    reading('days', async () => activity(
      await get(base + 'streams/stats/per-day' + query(dates[0]) + '&timeZone=' + encodeURIComponent(zone)),
      now, after => get(base + 'streams/stats' + query(after)))),
    reading('genres', () => get(base + 'top/genres' + query(start)).then(ranked)),
    reading('recent', () => get(base + 'streams/recent').then(recent))
  ]);
  const result: Listening = { start, today, checkedAt: now, days, genres, recent: plays, issues, observed };
  await writeAtomic(file(user), JSON.stringify(result)).catch(() => {});
  return result;
}

// A streaming album is useful for tags but cannot establish a physical pressing.
const cataloguePlays = new Map<string, { until: number; data: Promise<ReturnType<typeof recent>> }>();
async function forMatching(user: string) {
  const cached = await saved(user);
  if (cached?.recent && (cached.observed.recent ?? 0) > Date.now() - 3_600_000) return cached.recent;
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
