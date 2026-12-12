import { z } from 'zod';
import type { Tracklist } from '../../music/tracks.ts';

const editions = z.object({
  releases: z.array(z.object({
    id: z.uuid(), status: z.string().nullish(), date: z.string().nullish(),
    disambiguation: z.string().nullish(),
    media: z.array(z.object({ format: z.string().nullish(), 'track-count': z.int() }))
  }))
});

// Stay within the identified release group. Prefer the most frequent track count
// among early official editions and exclude explicitly expanded configurations.
export function standardEdition(raw: unknown) {
  const candidates = editions.parse(raw).releases
    .filter(r => r.status === 'Official' && r.date && r.media.length &&
      !/deluxe|bonus|expanded|limited|anniversary|promo|edition|box set/i.test(r.disambiguation ?? ''))
    .sort((a, b) => a.date!.localeCompare(b.date!));
  const first = candidates[0];
  if (!first) return null;
  const early = candidates.filter(r => r.date!.slice(0, 4) === first.date!.slice(0, 4));
  const count = (r: typeof first) => r.media.reduce((n, m) => n + m['track-count'], 0);
  const counts = new Map<number, number>();
  for (const r of early) counts.set(count(r), (counts.get(count(r)) ?? 0) + 1);
  const common = [...counts].sort(([a,x],[b,y]) => y - x || a - b)[0][0];
  const standard = early.filter(r => count(r) === common);
  return (standard.find(r => r.media[0]?.format === 'CD') ?? standard[0]).id;
}

const response = z.object({
  media: z.array(z.object({
    position: z.int().positive(), format: z.string().nullish(), 'track-count': z.int(),
    tracks: z.array(z.object({
      number: z.string(), title: z.string().nullish(),
      recording: z.object({ title: z.string() }).optional(), length: z.int().nonnegative().nullish()
    }))
  }))
});

export function parseTracks(raw: unknown, edition: boolean): Tracklist | null {
  const { media } = response.parse(raw);
  if (!media.length || media.some(disc => !disc.tracks.length || disc.tracks.length !== disc['track-count'])) return null;
  let total = 0;
  let complete = true;
  const discs = media.map(disc => ({
    position: disc.position, format: disc.format ?? null,
    tracks: disc.tracks.map(track => {
      if (!track.length) complete = false;
      else total += track.length;
      return { title: track.title || track.recording?.title || '', number: track.number, length: track.length || null };
    })
  }));
  return { edition, media: discs, runtime: complete ? total : null };
}
