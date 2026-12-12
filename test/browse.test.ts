import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { browse, choices, shelfRows } from '../src/lib/music/browse.ts';
import { prominent, lightText } from '../src/lib/music/color.ts';

const row: Release = {
  ...blankRelease('Owned'), id: 'a', deletedAt: null, artist: 'Björk', title: 'Post',
  genres: ['Pop','Electronic'], styles: ['Trip Hop','Art Pop'], format: 'CD', year: 1995
};
const records: Release[] = [row, { ...row, id: 'b', year: null, genres: [] },
  { ...row, id: 'c', year: 1997, artist: 'Other', format: 'Vinyl' }];
const all = { query: '', genre: '', style: '', formats: [] };

it('combines normalized search, membership and multiple formats', () => {
  expect(browse(records, {
    query: 'post Bjork', genre: 'Electronic', style: 'Art Pop', formats: ['CD','Vinyl']
  }, 'title', false)).toEqual([row]);
  expect(choices(records, 'genres')).toEqual(['Electronic','Pop']);
  expect(browse(records, { ...all, style: 'Pop' }, 'artist', false)).toHaveLength(0);
  expect(browse(records, { ...all, formats: ['Vinyl'] }, 'artist', false)).toEqual([records[2]]);
});

it('keeps missing years last and wraps shelves without losing records', () => {
  expect(browse(records, all, 'year', true).map(r => r.id)).toEqual(['c','a','b']);
  expect(browse(records, all, 'year', false).map(r => r.id)).toEqual(['a','c','b']);
  const rows = shelfRows(records, 50, false);
  expect(rows.map(group => group.length)).toEqual([2,1]);
  expect(rows.flat().map(item => item.record)).toEqual(records);
});

it('extracts prominent opaque colours and contrasts the lettering', () => {
  const sample = new Uint8ClampedArray([80,20,30,255,82,20,30,255,255,255,255,0]);
  expect(prominent(sample)).toEqual([81,20,30]);
  expect(lightText([81,20,30])).toBe(true);
  expect(lightText([235,228,220])).toBe(false);
});
