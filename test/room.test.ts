import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { it, expect } from 'vitest';
import { roomSchema, RoomStore } from '../src/lib/server/room.ts';
import sharp from 'sharp';
import { destination } from '../src/lib/room/navigation.ts';
import { blankProfile, changed, defaultRoom, visibleRoom } from '../src/lib/room/configuration.ts';
import { decorations, views } from '../src/lib/room/catalogue.ts';
import { blankRelease } from '../src/lib/music/release.ts';

it('validates all eight placements, material and view IDs, and the single window rule', () => {
  const room = defaultRoom();
  expect(roomSchema.parse(room)).toEqual(room);
  const valid = () => roomSchema.safeParse(room).success;
  room.positions[1].upper = {id:'window'};
  expect(valid()).toBe(false);
  room.positions[1].upper = {id:'plant1'};
  expect(valid()).toBe(false);
  room.positions[1].upper = {id:'album'};
  expect(valid()).toBe(false);
  room.positions[1].upper = null;
  room.positions[1].lower = {id:'window'};
  expect(valid()).toBe(false);
  room.positions[1].lower = null;
  expect(valid()).toBe(true);
  for (const invalid of [{floor:'stone'}, {wall:'other'}, {version:2}, {view:'unknown'}, {positions:[]}])
    expect(roomSchema.safeParse({...room,...invalid}).success).toBe(false);
  expect(new Set(decorations.map(d=>d.id)).size).toBe(decorations.length);
  expect(views).toHaveLength(7);
});

it('resolves framed covers only against active owned IDs', () => {
  const room = defaultRoom();
  const row = {...blankRelease('Owned'),id:'album-test',deletedAt:null};
  room.positions[0].upper = {id:'album',releaseId:row.id};
  expect(visibleRoom(room,[row]).positions[0].upper?.releaseId).toBe(row.id);
  expect(visibleRoom(room,[{...row,status:'Wishlist'}]).positions[0].upper).toBeNull();
  expect(visibleRoom(room,[{...row,deletedAt:'today'}]).positions[0].upper).toBeNull();
  expect(visibleRoom(room,[]).positions[0].upper).toBeNull();
});

it('persists selections across restarts without replacing concurrent or unsupported configurations', async () => {
  const path = join(await mkdtemp(join(tmpdir(),'archive-room-')), 'room.json');
  const store = new RoomStore(path);
  const {revision,config} = await store.read();
  const saved = await store.save({...config,open:true,view:'view4'},revision);
  expect(saved?.config.open).toBe(true);
  expect(await new RoomStore(path).read()).toEqual(saved);
  expect(await store.save(config,revision)).toBeNull();
  await writeFile(path,'{"version":22}');
  await expect(store.read()).rejects.toThrow();
});

it('migrates only retired and duplicate placements while preserving finishes',async()=>{
  const path = join(await mkdtemp(join(tmpdir(),'archive-legacy-')), 'room.json');
  const config = defaultRoom();
  config.floor = 'hardwood';
  config.positions[1].lower = {id:'stereo'};
  config.positions[3].lower = {id:'plant1'};
  expect(roomSchema.safeParse(config).success).toBe(false);
  await writeFile(path,JSON.stringify(config));
  const {config:room}=await new RoomStore(path).read();
  expect(room.positions.map(p=>p.lower?.id ?? null)).toEqual(['couch1',null,'plant1',null]);
  expect(room.floor).toBe('hardwood');
  room.positions[3].lower={id:'plant1'};
  expect(roomSchema.safeParse(room).success).toBe(false);
  room.positions[3].lower={id:'plant2'};
  expect(roomSchema.safeParse(room).success).toBe(true);
  room.positions[3].upper=room.positions[2].upper={id:'album',releaseId:'x'};
  expect(roomSchema.safeParse(room).success).toBe(false);
});

it('compares settings, re-encodes local portraits and removes them atomically',async()=>{
  const path=join(await mkdtemp(join(tmpdir(),'profile-')),'room.json');
  const store=new RoomStore(path);
  const initial=await store.read();
  const draft=structuredClone(initial);
  draft.config.wall='black';
  expect(changed(initial,draft)).toBe(true);
  draft.config.wall='white';
  expect(changed(initial,draft)).toBe(false);
  draft.profile.displayName='   ';
  expect(changed(initial,draft)).toBe(false);
  const png=await sharp({create:{width:420,height:240,channels:3,background:'black'}}).png().toBuffer();
  const profile={displayName:'Listener',picture:'data:image/png;base64,'+png.toString('base64')};
  const saved=await store.save(initial.config,initial.revision,profile);
  expect(saved?.profile.picture).toMatch(/^data:image\/webp/);
  expect(await new RoomStore(path).read()).toEqual(saved);
  await expect(store.save(initial.config,saved!.revision,{...profile,picture:'data:image/png;base64,dGVzdA=='})).rejects.toThrow();
  expect((await store.save(initial.config,saved!.revision,blankProfile()))?.profile.picture).toBeNull();
});

it('wraps horizontal shortcuts and supports direct jumps',()=>{
  expect(['ArrowLeft','A','a'].map(k=>destination(0,k))).toEqual([2,2,2]);
  expect(['ArrowRight','D','d'].map(k=>destination(2,k))).toEqual([0,0,0]);
  expect(['1','2','3','4','q'].map(k=>destination(1,k))).toEqual([0,1,2,null,null]);
});
