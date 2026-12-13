import { expect, it } from 'vitest';
import { blankRelease } from '../src/lib/music/release.ts';
import { commandSchema } from '../src/lib/server/validation.ts';
import { decide } from '../src/lib/server/library.ts';
import { canonicalTags, dictionary } from '../src/lib/music/vocabulary.ts';
import { variations, type Edition } from '../src/lib/music/metadata.ts';

it('requires a format only for owned copies and never infers it for a new wish', () => {
  const data = {...blankRelease('Wishlist'),artist:'A',title:'B'};
  expect(commandSchema.safeParse({action:'add',data}).success).toBe(true);
  expect(commandSchema.safeParse({action:'add',data:{...data,status:'Owned'}}).success).toBe(false);
  expect(decide([],{action:'add',data:{...data,format:'CD'}})).toMatchObject({record:{format:null}});
  const before = {...data,id:'a',year:1994,deletedAt:null};
  const legacy = {...before,format:'CD' as const};
  expect(decide([legacy],{action:'edit',original:legacy,data:{...data,year:1994,format:'Vinyl'}}))
    .toMatchObject({record:{format:'CD'}});
  expect(decide([before],{action:'add',convert:before,data:{...data,status:'Owned',format:'Vinyl',year:1995}}))
    .toMatchObject({record:{format:'Vinyl',year:1994,id:'a'}});
});

it('collapses manufacturing variations while retaining content differences', () => {
  const edition:Edition = {description:'JP',releaseId:'a',format:'CD',editionYear:1997,labels:[],tracks:11};
  const page = [edition,{...edition,description:'US',releaseId:'b',editionYear:2007}];
  expect(variations(page,'CD')).toEqual([]);
  expect(variations([...page,{...edition,tracks:15,variation:'deluxe edition',releaseId:'c'}],'CD')
    .map(x=>x.label)).toEqual(['11 tracks','deluxe · 15 tracks']);
  expect(variations(page,'Vinyl')).toEqual([]);
});

it('preserves legacy values and requires canonical, distinct new MusicBrainz tags', () => {
  const tags = ['hip hop','metal','hip-hop'];
  expect(dictionary(tags).size).toBe(2);
  expect(canonicalTags(['Local','Hip-Hop'],['Local'],tags)).toEqual(['Local','hip hop']);
  expect(canonicalTags(['metal','MÉTAL'],[],tags)).toBeNull();
  expect(canonicalTags(['Invented'],[],tags)).toBeNull();
  expect(canonicalTags(['trip hop'],[],[])).toBeNull();
});
