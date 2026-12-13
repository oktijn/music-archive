import { normalize, type Release } from './release.ts';
import type { Tracklist } from './tracks.ts';

export const points = [6, 5, 4, 3, 2, 1] as const;
export const scoreKey = 'music-archive:albums:1';
export const albumId = (row: Release) => row.groupId ?? row.id;

export function eligible(records: Release[], owned: boolean, wishlist: boolean) {
  const albums = new Map<string, Release>();
  for (const row of records) {
    if (row.deletedAt || !row.artist || !row.title || row.type === 'Single' ||
      !(row.status === 'Owned' ? owned : wishlist)) continue;
    if (!row.year && !row.genres.length && !row.styles.length && !row.artwork && !row.groupId && !row.releaseId) continue;
    const existing = albums.get(albumId(row));
    if (!existing || quality(row) > quality(existing)) albums.set(albumId(row), row);
  }
  return [...albums.values()].sort((a,b) => a.title.localeCompare(b.title) ||
    a.artist.localeCompare(b.artist) || a.id.localeCompare(b.id));
}

function quality(row: Release) {
  return Number(!!row.year) + Number(!!(row.groupId || row.releaseId)) + Number(!!row.artwork) +
    2 * Number(!!(row.genres.length || row.styles.length));
}

export function draw(pool: Release[], seen: string[]) {
  const playable = pool.filter(r => quality(r) >= 2);
  const candidates = playable.length ? playable : pool;
  const avoid = new Set(seen.slice(0, Math.min(12, candidates.length - 1)));
  const fresh = candidates.filter(r => !avoid.has(albumId(r)));
  const complete = fresh.filter(r => quality(r) === 5);
  const choices = complete.length >= 2 ? complete : fresh;
  return choices[Math.floor(Math.random() * choices.length)];
}

export function artHint(attempt:number, ended:boolean) {
  if (ended) return 'cover';
  if (attempt >= 5) return 'blur';
  return attempt >= 3 ? 'color' : 'hidden';
}

export function trackHint(list: Tracklist | null, album: string) {
  const titles = new Set(list?.media.flatMap(m => m.tracks.map(t => t.title.trim())).filter(Boolean));
  const name = normalize(album);
  const safe = [...titles].filter(t => normalize(t) !== name && !(name.length > 3 && normalize(t).includes(name)));
  return (safe.length ? safe : [...titles]).slice(0, 3);
}

export function outcome(answer: Release, guess: Release | null, attempt: number) {
  if (guess && (answer.id === guess.id || albumId(answer) === albumId(guess))) return points[attempt-1];
  return attempt === points.length ? 0 : null;
}

export function initialScore() {
  return { total: 0, streak: 0, best: 0, rounds: 0, wins: 0, attempts: points.map(() => 0) };
}
export type Score = ReturnType<typeof initialScore>;

export function scoreAfter(score: Score, attempt: number, won: boolean): Score {
  const streak = won ? score.streak + 1 : 0;
  return { total: score.total + (won ? points[attempt - 1] : 0), streak,
    best: Math.max(score.best, streak), rounds: score.rounds + 1, wins: score.wins + Number(won),
    attempts: score.attempts.map((n,i) => n + Number(won && i === attempt - 1)) };
}

export function readScore(raw: string | null): Score {
  try {
    const score = JSON.parse(raw ?? 'null');
    const count = (n: number) => Number.isSafeInteger(n) && n >= 0;
    if ([score.total, score.streak, score.best, score.rounds, score.wins].every(count) &&
        Array.isArray(score.attempts) && score.attempts.length === points.length &&
        score.attempts.every(count) && score.streak <= score.best && score.best <= score.wins &&
        score.wins <= score.rounds) return score;
  } catch { /* Missing or unreadable local data. */ }
  return initialScore();
}
