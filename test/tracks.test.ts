import { expect, it } from 'vitest';
import { duration, side } from '../src/lib/music/tracks.ts';
import { standardEdition, parseTracks } from '../src/lib/server/metadata/tracks.ts';

it('uses an official standard release and excludes expanded editions', () => {
  const base = { status: 'Official', date: '1997', media: [{ format: 'CD', 'track-count': 10 }] };
  const id = crypto.randomUUID();
  const others = [
    { ...base, id: crypto.randomUUID(), disambiguation: 'deluxe' },
    { ...base, id: crypto.randomUUID(), status: 'Bootleg' }
  ];
  expect(standardEdition({ releases: others })).toBeNull();
  expect(standardEdition({ releases: [...others, { ...base, id }] })).toBe(id);
});

it('preserves disc and side numbering and reports runtime only for complete data', () => {
  const disc = { position: 1, format: 'Vinyl', 'track-count': 1,
    tracks: [{ number: 'A1', title: 'First', length: 155000 }] };
  const parsed = parseTracks({ media: [disc, { ...disc, position: 2 }] }, true)!;
  expect(parsed.edition).toBe(true);
  expect(parsed.media).toHaveLength(2);
  expect(side(parsed.media[0].tracks[0].number)).toBe('A');
  expect(side('01')).toBeUndefined();
  expect(duration(parsed.runtime!)).toBe('5:10');
  expect(parseTracks({ media: [{ ...disc, tracks: [{ number: '1', title: 'A' }] }] }, false)?.runtime).toBeNull();
  expect(parseTracks({ media: [{ ...disc, 'track-count': 5 }] }, false)).toBeNull();
});
