import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { browse, choices, groupName } from '../src/lib/music/browse.ts';
import { displayFormat, wishlistFormats } from '../src/lib/music/formats.ts';
import { shelfRows } from '../src/lib/music/shelves.ts';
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
  const rows = shelfRows(records, 50);
  expect(rows.map(group => group.slots.length)).toEqual([2,1]);
  expect(rows.flatMap(s => s.slots).map(item => item.record)).toEqual(records);
});

it('extracts prominent opaque colours and contrasts the lettering', () => {
  const sample = new Uint8ClampedArray([80,20,30,255,82,20,30,255,255,255,255,0]);
  expect(prominent(sample)).toEqual([81,20,30]);
  expect(lightText([81,20,30])).toBe(true);
  expect(lightText([235,228,220])).toBe(false);
});

it('packs matching formats and labelled groups once, preserving primary and secondary tags', () => {
  const multiple = Array.from({length:90}, (_,i) => ({
    ...row, status:'Wishlist' as const, id:'wish-' + i, artist:'Artist ' + Math.floor(i/3)
  }));
  const formats = wishlistFormats(multiple);
  const rows = shelfRows(multiple, 417, 'artist');
  expect(new Set(rows.map(s => s.format)).size).toBe(2);
  expect(new Set(rows.flatMap(s => s.slots.map(slot => slot.record.id))).size).toBe(90);
  for (const shelf of rows) {
    expect(shelf.plates[0].label).toBeTruthy();
    expect(shelf.slots.every(s => s.record.format === 'CD' && displayFormat({...s.record}, formats) === shelf.format)).toBe(true);
    expect(shelf.plates.reduce((sum,s)=>sum+s.width,0)).toBeLessThanOrEqual(417);
  }
  expect(groupName(row,'genres')).toBe('Pop');
  expect(groupName(row,'styles')).toBe('Trip Hop');
  expect(groupName(row,'title')).toBe('P');
  expect(groupName(row,'year')).toBe('1990s');
  expect(groupName(records[1],'genres')).toBe('Unknown');
  expect(browse(records,all,'genres',true).at(-1)?.id).toBe('b');
});
