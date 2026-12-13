import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { floors, locations, views, walls } from '../room/catalogue.ts';
import { encode } from './artwork/storage.ts';
import { compatible, blankProfile, defaultRoom, type Profile, type RoomConfig, type RoomSnapshot } from '../room/configuration.ts';
import { baseboards,type Trim } from '../room/modules.ts';
import { digest, writeAtomic } from './cache.ts';
import { exclusive } from './coordination.ts';

const choice = z.strictObject({id:z.string(), releaseId:z.string().min(1).optional()})
  .refine(p => (p.id === 'album') === Boolean(p.releaseId)).nullable();

const layout = z.strictObject({
  version:z.literal(1), trim:z.enum(Object.keys(baseboards) as Trim[]).optional(), wall:z.enum(wallsKeys()), floor:z.enum(floorKeys()), open:z.boolean(),
  view:z.string().refine(id => views.some(([key]) => key === id)),
  positions:z.array(z.strictObject({upper:choice, lower:choice})).length(locations.length)
});
export const roomSchema = layout.refine(room => room.positions.every((pos,i) =>
  (!pos.upper || compatible(room,i,'upper',pos.upper.id,pos.upper.releaseId)) &&
  (!pos.lower || compatible(room,i,'lower',pos.lower.id))));

const limit = 2 * 1024 * 1024;
export const profileSchema = z.strictObject({
  displayName:z.string().trim().max(64).regex(/^[^\p{Cc}]*$/u),
  picture:z.string().max(Math.ceil(limit/3)*4+32).regex(/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/).nullable()
});
export const preferencesSchema = z.strictObject({config:roomSchema,profile:profileSchema});
const stored = preferencesSchema.extend({version:z.literal(2)});

export async function picture(value:string) {
  const bytes = Buffer.from(value.slice(value.indexOf(',')+1),'base64');
  if (bytes.length > limit) throw new Error('Image too large');
  const output = await encode(bytes,320);
  return 'data:image/webp;base64,' + output.toString('base64');
}

function legacy(value:unknown) {
  const room = layout.parse(value);
  // Retain the first copy of duplicated v1 decorations. Retire only the old console.
  const seen = new Set<string>();
  for (const pos of room.positions) {
    for (const level of ['upper','lower'] as const) {
      const item = pos[level];
      if (!item) continue;
      const key = item.releaseId ?? item.id;
      if (item.id === 'stereo' || seen.has(key)) pos[level] = null;
      seen.add(key);
    }
  }
  return roomSchema.parse(room);
}

function wallsKeys() { return Object.keys(walls) as (keyof typeof walls)[]; }
function floorKeys() { return Object.keys(floors) as (keyof typeof floors)[]; }

function snapshot(config:RoomConfig,profile = blankProfile()):RoomSnapshot {
  return {config,profile,revision:digest(JSON.stringify({config,profile}))};
}

export interface PreferencesRepository {
  read():Promise<RoomSnapshot>;
  save(config:RoomConfig,revision:string,profile?:Profile):Promise<RoomSnapshot|null>;
}

export class RoomStore implements PreferencesRepository {
  private file: string;
  constructor(file = '.local/room.json') { this.file = file; }

  async read() {
    try {
      const value = JSON.parse(await readFile(this.file,'utf8'));
      if (value?.version === 1) return snapshot(legacy(value));
      const {config,profile} = stored.parse(value);
      return snapshot(config,profile);
    }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return snapshot(defaultRoom());
      throw error;
    }
  }

  save(config: RoomConfig, revision: string, profile?:Profile) {
    return exclusive('room-write', async () => {
      const current = await this.read();
      if (current.revision !== revision) return null;
      const next = stored.parse({version:2,config,profile:profile ?? current.profile});
      if (next.profile.picture && next.profile.picture !== current.profile.picture) {
        try { next.profile.picture = await picture(next.profile.picture); }
        catch { throw new RangeError('Choose a still JPEG, PNG or WebP under 2 MiB.'); }
      }
      await writeAtomic(this.file,JSON.stringify(next));
      return snapshot(next.config,next.profile);
    });
  }
}
