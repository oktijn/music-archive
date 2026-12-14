import {it,expect,vi} from 'vitest';
import {blankRelease} from '../src/lib/music/release.ts';

const lookup=vi.hoisted(()=>vi.fn());
vi.mock('../src/lib/server/metadata/index.ts',()=>({coverMatch:lookup}));

it('deduplicates negative results, expires them, and keeps provider failures separate',async()=>{
  const {cover,missing}=await import('../src/lib/server/artwork/index.ts');
  const row={...blankRelease('Wishlist'),id:'miss-test',deletedAt:null};
  const clock=vi.spyOn(Date,'now').mockReturnValue(10000);
  try{
    lookup.mockResolvedValue(null);
    const read=()=>cover(row,'1',false);
    expect(await Promise.all([read(),read()])).toEqual([null,null]);
    expect(missing(row.id,'1')).toBe(true);
    expect(missing(row.id,'2')).toBe(false);
    expect(await read()).toBeNull();
    expect(lookup).toHaveBeenCalledTimes(1);
    clock.mockReturnValue(1_000_000);
    expect(missing(row.id,'1')).toBe(false);
    lookup.mockRejectedValueOnce(Error('temporary'));
    await expect(read()).rejects.toThrow('temporary');
    await expect(read()).rejects.toThrow('Retry later');
    expect(missing(row.id,'1')).toBe(false);
    clock.mockReturnValue(1_061_000);
    expect(await read()).toBeNull();
    expect(lookup).toHaveBeenCalledTimes(3);
  }finally{clock.mockRestore()}
});
