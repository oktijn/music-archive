import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { draw, eligible, initialScore, outcome, readScore, scoreAfter, trackHint } from '../src/lib/music/game.ts';

const row: Release = { ...blankRelease('Owned'), id:'a', deletedAt:null, artist:'One',
  title:'Same title', year:2004, genres:['Jazz'], groupId:'group' };
const edition = {...row,id:'b',format:'Vinyl' as const};
const other = {...row,id:'c',artist:'Two',groupId:null,status:'Wishlist' as const};

it('deduplicates editions, distinguishes namesakes and respects both sources', () => {
  const all = [row,edition,other,{...row,deletedAt:'yesterday',id:'trash',groupId:null}];
  expect(eligible(all,true,true)).toEqual([row,other]);
  expect(eligible([{...other,year:null,genres:[]}],true,true)).toEqual([]);
  expect(eligible(all,true,false)).toEqual([row]);
  expect(eligible(all,false,true)).toEqual([other]);
  expect(draw([row,other], ['group'])).toBe(other);
  expect(outcome(row,edition,1)).toBe(6);
  expect(outcome({...row,groupId:null},row,2)).toBe(5);
  expect(outcome(row,other,1)).toBeNull();
});

it('advances skipped attempts and persists the new score distribution independently', () => {
  let score = initialScore();
  for (let n=1;n<=6;n++) {
    expect(outcome(row,null,n)).toBe(n===6 ? 0 : null);
    expect(outcome(row,row,n)).toBe(7-n);
    score = scoreAfter(score,n,true);
  }
  score = scoreAfter(score,6,false);
  expect(readScore(JSON.stringify(score))).toEqual({
    total:21,streak:0,best:6,rounds:7,wins:6,attempts:[1,1,1,1,1,1]
  });
  expect(readScore('{"total":999}')).toEqual(initialScore());
});

it('prefers up to three distinct, non-title tracks when available', () => {
  const hint = (...titles:string[]) => trackHint({edition:false,runtime:null,media:[{
    position:1,format:null,tracks:titles.map(title=>({title,length:null,number:'1'}))
  }]},row.title);
  expect(hint('Same Title','A','A','B','C','D')).toEqual(['A','B','C']);
  expect(hint('A','B')).toEqual(['A','B']);
  expect(trackHint(null,row.title)).toEqual([]);
});
