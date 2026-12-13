import { expect, it, vi } from 'vitest';
import { blankRelease } from '../src/lib/music/release.ts';
import { verifyManualTags, vocabulary } from '../src/lib/server/metadata/vocabulary.ts';

const request = vi.hoisted(()=>vi.fn());
vi.mock('$app/env/private',()=>({MUSICBRAINZ_CONTACT:''}));
vi.mock('../src/lib/server/metadata/requests.ts',()=>({musicBrainzRequest:request}));
vi.mock('../src/lib/server/cache.ts',()=>({cachedJson:(_file:string,load:()=>Promise<unknown>)=>load()}));

const groupId = '810272e0-aef1-3d85-b2d3-e512e87fc38c';
const original = {...blankRelease('Wishlist'),groupId,deletedAt:null,id:'local'};
const official = Array.from({length:100},(_,i)=>'test genre '+i).join('\n');

it('accepts verified group tags and official names, excluding negative votes and other groups', async()=>{
  const group = {id:groupId,tags:[{name:'active tag',count:1},{name:'rejected',count:-1}]};
  request.mockResolvedValueOnce(official).mockResolvedValueOnce(group);
  const list = await vocabulary(groupId);
  expect(list.partial).toBe(false);
  expect(list.tags).toContain('active tag');
  expect(list.tags).not.toContain('rejected');
  request.mockResolvedValueOnce(official).mockResolvedValueOnce({...group,id:crypto.randomUUID()});
  const partial = await vocabulary(groupId);
  expect(partial.partial).toBe(true);
  expect(partial.tags).not.toContain('active tag');
  expect(partial.tags).toContain('test genre 0');
});

it('permits unrelated corrections offline and refuses unverified new tags',async()=>{
  const data = {...blankRelease('Wishlist'),genres:['legacy tag']};
  const edit = {action:'edit' as const, original:{...original,genres:['legacy tag']},data};
  request.mockReset().mockRejectedValue(new Error('offline'));
  await verifyManualTags(edit);
  expect(request).not.toHaveBeenCalled();
  data.genres.push('invented');
  await expect(verifyManualTags(edit)).rejects.toMatchObject({status:503});
  request.mockResolvedValueOnce(official);
  await expect(verifyManualTags(edit)).rejects.toMatchObject({status:400});
  data.genres[1] = 'Test-genre 1';
  request.mockResolvedValueOnce(official);
  await verifyManualTags(edit);
  expect(data.genres).toEqual(['legacy tag','test genre 1']);
});
