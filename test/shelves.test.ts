import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { groupName } from '../src/lib/music/browse.ts';
import { wishlistFormats, displayFormat } from '../src/lib/music/formats.ts';
import { shelfRows } from '../src/lib/music/shelves.ts';

function catalogue(length:number):Release[] {
  return Array.from({length}, (_,i) => ({
    ...blankRelease('Owned'), id:'album-' + i, deletedAt:null, artist:'Band ' + Math.floor(i/6),
    title:'Track ' + i, format: i < length/2 ? 'Vinyl' : 'CD'
  }));
}

it('classifies the first NFC character after whitespace, keeping only ASCII letters as initials', () => {
  const [record] = catalogue(1);
  const initial = (title:string) => groupName({...record,title},'title');
  for (const letter of 'abcdefghijklmnopqrstuvwxyz') {
    expect(initial('  ' + letter + 'est')).toBe(letter.toUpperCase());
  }
  for (const symbol of ['Æ','ア','あ','攻','.','†','É','E\u0301','☀️','😶','Ⅲ','Ａ']) {
    expect(initial('\t' + symbol + ' abc')).toBe('*');
  }
  for (const number of ['١',' 0','９','𝟚']) expect(initial(number + 'abc')).toBe('#');
  expect(initial(' \n ')).toBe('Unknown');
});

it('keeps normalized artist discographies together independently of ordering and real formats', () => {
  const records = catalogue(144).map(r => ({...r,status:'Wishlist' as const}));
  records[1].artist = '  BAND   0 ';
  const formats = wishlistFormats(records);
  expect(formats).toEqual(wishlistFormats(records.toReversed()));
  for (let i=0; i<records.length; i+=6) {
    expect(new Set(records.slice(i,i+6).map(r=>formats.get(r.id))).size).toBe(1);
  }
  expect(Math.abs([...formats.values()].filter(f => f === 'CD').length - 72)).toBeLessThan(12);
  for (const r of catalogue(144)) expect(displayFormat(r,formats)).toBe(r.format);
  expect(wishlistFormats([{...records[0],deletedAt:'2026-01-01'}]).size).toBe(0);
});

it('reserves real horizontal and vertical space and never duplicates or hides releases', () => {
  const records = catalogue(128);
  for (const width of [25, 83, 280, 341, 445, 675, 827, 1600]) {
    for (const key of [undefined, 'artist', 'title'] as const) {
      const shelves = shelfRows(records,width,key);
      expect(shelves).toEqual(shelfRows(records,width,key));
      const ids = shelves.flatMap(s=>s.slots.map(slot=>slot.record.id));
      expect(ids.sort()).toEqual(records.map(r=>r.id).sort());
      for (const row of shelves) {
        expect(Boolean(row.label)).toBe(Boolean(key));
        let right = 0, top = 0;
        for (const slot of row.slots) {
          expect(slot.record.format).toBe(row.format);
          expect(slot.height+slot.bottom).toBeLessThanOrEqual(row.height);
          if (slot.bottom) {
            expect(slot.orientation).toBe('stack');
            expect(slot.bottom).toBe(top);
            expect(slot.left + slot.width).toBe(right);
          } else {
            const angle=(slot.lean??0)*Math.PI/180;
            const prev=row.slots[row.slots.indexOf(slot)-1];
            if(slot.lean && prev?.lean===slot.lean){
              expect((slot.left-prev.left)*Math.cos(angle)).toBeCloseTo(prev.width,5);
            }else expect(slot.left-slot.height*Math.sin(angle)).toBeGreaterThanOrEqual(right-.0001);
            expect(slot.height*Math.cos(angle)+slot.width*Math.sin(angle)).toBeLessThan(row.height+32);
          }
          right = slot.left + slot.width;
          top = slot.height + slot.bottom;
          expect(right).toBeLessThanOrEqual(width);
        }
      }
    }
  }
});

it('merges initial ranges by capacity, ordering numbers then symbols, and keeps unknown data separate', () => {
  const rows:Release[] = catalogue(6).map((r,i) => ({...r,format:'CD',title:['†','1','C','W','D','A'][i]}));
  const labels = (width:number,reverse = false) => shelfRows(rows,width,'title',undefined,undefined,reverse).map(r=>r.label);
  expect(labels(150)).toEqual(['A–*']);
  expect(labels(125)).toEqual(['A–#','*']);
  expect(labels(100,true)).toEqual(['*–D','C–A']);
  expect(shelfRows(rows.map((r,i)=>({...r,genres:i<3 ? ['Pop','Blues'] : i<5 ? ['Rock'] : []})),600,'genres')
    .map(r=>r.label)).toEqual(['Pop · Rock','Unknown']);
  const sparse = shelfRows(catalogue(30),1500,'artist');
  expect(sparse).toHaveLength(2);
  expect(sparse.map(row=>row.slots.some(s=>s.orientation==='front'))).toEqual([true,true]);
});

it('preserves stack cadence, slants and sparse front displays on ungrouped shelves', () => {
  const rows = shelfRows(catalogue(1800),650);
  const count = rows.filter(r=>r.stackEligible).length;
  const stacks = rows.filter(row=>row.slots.some(s=>s.orientation === 'stack')).length;
  expect(Math.abs(stacks - count*.4)).toBeLessThan(1);
  expect(rows.some(row=>row.slots.some(s=>s.orientation==='slant'))).toBe(true);
  const sparse=shelfRows(catalogue(18),1450);
  expect(sparse.some(row=>row.slots.some((s,i)=>s.lean===15&&row.slots[i+1]?.lean===15))).toBe(true);
  expect(shelfRows(catalogue(1),450)[0].slots[0].orientation).toBe('front');
  expect(shelfRows(catalogue(1),280)[0].slots[0].orientation).toBe('upright');
});

it('prefers a known cover and reserves the full width even in the middle of a run', () => {
  const rows:Release[] = catalogue(10).map(r=>({...r,format:'CD'}));
  const [shelf] = shelfRows(rows,900,undefined,new Map(),r=>r.id==='album-7');
  const cover = shelf.slots[7];
  expect(cover.orientation).toBe('front');
  expect(shelf.slots[8].left).toBeGreaterThanOrEqual(cover.left+cover.width);
});
