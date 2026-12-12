import { expect,it } from 'vitest';
import { accepts,evaluate,initialScore,scoreAfter,readScore } from '../src/lib/music/game.ts';
import { searchFor } from '../src/lib/music/text.ts';
import { shelfRows } from '../src/lib/music/browse.ts';
import { blankRelease } from '../src/lib/music/release.ts';

it('scores partial answers and keeps an all-time high across a failed round and reload', () => {
  const song = ['Jóga','Björk','Homogenic'];
  let stats = initialScore;
  for (const [hits,expected] of [[1,1],[2,2],[3,6],[0,0]]) {
    const guesses = song.map((name,i) => i<hits ? name : '');
    const {points} = evaluate(guesses,song,[]);
    expect(points).toBe(expected);
    stats = scoreAfter(stats,points);
  }
  expect(readScore(JSON.stringify(stats))).toEqual({ rounds:4, streak:0, best:3, total:9, perfect:1 });
  expect(readScore('corrupt')).toEqual(initialScore);
});

it('allows supplied aliases, accent and spelling differences without accepting substrings or different numbers', () => {
  expect(accepts('Joga','Jóga')).toBe(true);
  expect(accepts('homogenci','Homogenic')).toBe(true);
  expect(accepts('alias','An Artist',['Alias'])).toBe(true);
  expect(accepts('part 1','Part 2')).toBe(false);
  expect(accepts('love','All Is Full of Love')).toBe(false);
  expect(accepts('true','blue')).toBe(false);
  expect(accepts('','Title')).toBe(false);
});

it('matches normalized partial terms and transpositions, preserving deterministic shelf dimensions', () => {
  const item = { artist:'Björk',title:'Homogenic' };
  expect(searchFor('homog bjork')(item)).toBe(true);
  expect(searchFor('BjrOk homogenic')(item)).toBe(true);
  expect(searchFor('bjork vesper')(item)).toBe(false);
  const items = Array.from({length:300},(_,i) => ({...blankRelease('Owned'),id:String(i),deletedAt:null}));
  for (const vinyl of [true,false]) {
    const rows = shelfRows(items,354,vinyl);
    expect(rows).toEqual(shelfRows(items,354,vinyl));
    expect(rows.flat().some(s => s.gap)).toBe(true);
    expect(rows.every(row => row.reduce((sum,s) => sum + s.width + s.gap,0) <= 354)).toBe(true);
  }
});
