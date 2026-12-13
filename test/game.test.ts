import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import sharp from 'sharp';
import { artworkHint } from '../src/lib/server/artwork/hint.ts';
import { artHint, draw, eligible, initialScore, outcome, readScore, scoreAfter, trackHint } from '../src/lib/music/game.ts';

it('never offers unblurred artwork in an active round', () => {
  expect([1,2,3,4,5,6].map(n=>artHint(n,false))).toEqual(['hidden','hidden','color','color','blur','blur']);
  expect(artHint(1,true)).toBe('cover');
  expect(artHint(6,true)).toBe('cover');
});

it('reduces prominent lettering and complex designs to a single pixel and a defocused miniature', async () => {
  for (const design of ['<text x="0" y="130" font-size="94" fill="white">TITLE</text>',
    Array.from({length:140},(_,i)=>'<circle cx="'+i*37%256+'" cy="'+i*73%256+'" r="14" fill="rgb('+i+',50,215)"/>').join('')]) {
    const source = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#932208"/>'+design+'</svg>');
    const sample = await artworkHint(source,'color');
    const blurred = await artworkHint(source,'blur');
    expect(await sharp(sample!).metadata()).toMatchObject({width:1,height:1});
    expect(await sharp(blurred!).metadata()).toMatchObject({width:7,height:7});
    expect(new Set(await sharp(blurred!).greyscale().raw().toBuffer()).size).toBeGreaterThan(1);
  }
});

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
