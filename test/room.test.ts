import { mkdtemp, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { it, expect } from 'vitest';
import { roomSchema, RoomStore } from '../src/lib/server/room.ts';
import { defaultRoom, visibleRoom } from '../src/lib/room/configuration.ts';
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
