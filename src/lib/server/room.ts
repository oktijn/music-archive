import { readFile } from 'node:fs/promises';
import { z } from 'zod';
import { floors, locations, views, walls } from '../room/catalogue.ts';
import { compatible, defaultRoom, type RoomConfig, type RoomSnapshot } from '../room/configuration.ts';
import { digest, writeAtomic } from './cache.ts';
import { exclusive } from './coordination.ts';

const choice = z.strictObject({id:z.string(), releaseId:z.string().min(1).optional()})
  .refine(p => (p.id === 'album') === Boolean(p.releaseId)).nullable();

export const roomSchema = z.strictObject({
  version:z.literal(1), wall:z.enum(wallsKeys()), floor:z.enum(floorKeys()), open:z.boolean(),
  view:z.string().refine(id => views.some(([key]) => key === id)),
  positions:z.array(z.strictObject({upper:choice, lower:choice})).length(locations.length)
}).refine(room => room.positions.every((pos,i) =>
  (!pos.upper || compatible(room,i,'upper',pos.upper.id)) && (!pos.lower || compatible(room,i,'lower',pos.lower.id))));

function wallsKeys() { return Object.keys(walls) as (keyof typeof walls)[]; }
function floorKeys() { return Object.keys(floors) as (keyof typeof floors)[]; }

function snapshot(config: RoomConfig): RoomSnapshot {
  return {config, revision:digest(JSON.stringify(config))};
}

export class RoomStore {
  private file: string;
  constructor(file = '.local/room.json') { this.file = file; }

  async read() {
    try { return snapshot(roomSchema.parse(JSON.parse(await readFile(this.file,'utf8')))); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return snapshot(defaultRoom());
      throw error;
    }
  }

  save(config: RoomConfig, revision: string) {
    return exclusive('room-write', async () => {
      if ((await this.read()).revision !== revision) return null;
      const next = roomSchema.parse(config);
      await writeAtomic(this.file, JSON.stringify(next));
      return snapshot(next);
    });
  }
}
