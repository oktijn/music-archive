import {expect,it,vi} from 'vitest';
import {resolveSpotify} from '../src/lib/server/spotify.ts';
import {spacing,overview} from '../src/lib/components/room/camera.ts';
import {standard,validOrder,baseboards} from '../src/lib/room/modules.ts';
import {roomSchema} from '../src/lib/server/room.ts';
import {defaultRoom} from '../src/lib/room/configuration.ts';

it('requires immutable Spotify subjects and verified local ownership before login',async()=>{
  const query=vi.fn().mockResolvedValueOnce({rows:[]}).mockResolvedValue({rows:[{email:'verified@archive.test'}]});
  const claims={email:'other@archive.test',id:'mutable',account_id:'immutable'};
  expect(await resolveSpotify({query},{id:'mutable'})).toBeNull();
  expect(query).not.toHaveBeenCalled();
  expect(await resolveSpotify({query},claims)).toBeNull();
  expect((await resolveSpotify({query},claims))?.user.email).toBe('verified@archive.test');
  expect(query.mock.calls[0][1]).toEqual(['immutable']);
  const user={userId:'owner',email:'verified@archive.test'};
  expect((await resolveSpotify({query},claims,user))?.data.id).toBe('immutable');
  expect(query.mock.calls[2][1]).toEqual([user.userId,user.email]);
});

it('keeps the profile unique and last through any module change',()=>{
  expect(validOrder(standard)).toBe(true);
  expect(validOrder(['profile'])).toBe(true);
  for(const order of [[],['vector'],['profile','notes'],['unlisted','profile'],['profile','profile'],['game','game','profile']])
    expect(validOrder(order)).toBe(false);
});

it('accepts independent baseboard finishes and rejects forged surface ids',()=>{
  const config=defaultRoom();
  for(const trim of Object.keys(baseboards))expect(roomSchema.safeParse({...config,trim}).success).toBe(true);
  expect(roomSchema.safeParse({...config,trim:'custom'}).success).toBe(false);
});

it('centres decorations and keeps edge exploration within wall boundaries',()=>{
  const width=1000;
  const {slots,places,left,right}=spacing(width,400,[1.2,.7,1.3,1]);
  for(const i of [1,2])expect(slots[i]-width/2).toBe((places[i-1]+places[i])/2);
  const all=overview(2560,1440,1600,left,right);
  expect(all.min).toBeCloseTo(all.max);
  const phone=overview(390,750,2500,left,right);
  expect(phone.scale).toBeGreaterThan(.4);
  expect(phone.min).toBeLessThan(phone.max);
  expect(phone.min-195/phone.scale).toBeCloseTo(left);
  expect(phone.max+195/phone.scale).toBeCloseTo(right);
});
