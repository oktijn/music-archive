import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { browse, choices, featured } from '../src/lib/music/browse.ts';

const row: Release = {
  ...blankRelease('Owned'), id: 'a', deletedAt: null, artist: 'Björk', title: 'Post',
  acquired: '2026-07-12', genres: ['Pop', 'Electronic'], styles: ['Trip Hop', 'Art Pop'],
  labels: ['One', 'Two'], editionYear: 2000, rating: 4.5, value: 0, year: 1995
};
const records = [row, { ...row, id: 'b', value: null, genres: [], acquired: null },
  { ...row, id: 'c', value: 99.95, year: 1997, artist: 'Another' }];

it('mixes artists without demoting higher priority wishes', () => {
  expect(featured(records, 2).map(r => r.id)).toEqual(['a', 'c']);
  const wishes = records.map((r, i) => ({ ...r, status: 'Wishlist' as const, priority: i < 2 ? 1 : 2 }));
  expect(featured(wishes, 2).map(r => r.id)).toEqual(['a', 'b']);
});

it('combines normalized search, membership and inclusive ranges', () => {
  expect(browse(records, 'post Bjork', {
    genres: 'Electronic', styles: 'Art Pop', labels: 'Two', year: '1995', yearMax: '1996',
    editionYear: '2000', rating: '4.5', valueMax: '0', acquired: '2026-07-12', status: 'Owned'
  }, 'title', false)).toEqual([row]);
  expect(choices(records, 'genres')).toEqual(['Electronic', 'Pop']);
  expect(browse(records, '', { genres: 'Pop' }, 'artist', false)).toHaveLength(2);
  expect(browse(records, '', { styles: 'Pop' }, 'artist', false)).toHaveLength(0);
});

it('keeps missing values last in both directions and supports upper bounds alone', () => {
  expect(browse(records, '', {}, 'value', true).map(r => r.id)).toEqual(['c', 'a', 'b']);
  expect(browse(records, '', {}, 'value', false).map(r => r.id)).toEqual(['a', 'c', 'b']);
  expect(browse(records, '', { valueMax: '0' }, 'title', false)).toEqual([row]);
});
