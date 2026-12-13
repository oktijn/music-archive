import { decoration, type floors, type walls, type Level } from './catalogue.ts';
import type { Release } from '../music/release.ts';

export type Placement = { id: string; releaseId?: string };
export type Position = Record<Level, Placement | null>;
export interface RoomConfig {
  version: 1;
  wall: keyof typeof walls;
  floor: keyof typeof floors;
  view: string;
  open: boolean;
  positions: Position[];
}
export interface RoomSnapshot { config: RoomConfig; revision: string }

export function defaultRoom(): RoomConfig {
  return {
    version:1, wall:'white', floor:'concrete', view:'view1', open:false,
    positions:[
      { upper:{id:'window'}, lower:{id:'couch1'} },
      { upper:null, lower:{id:'stereo'} },
      { upper:null, lower:{id:'plant1'} },
      { upper:null, lower:{id:'sofa3'} }
    ]
  };
}

export function compatible(room: RoomConfig, index: number, level: Level, id: string) {
  const item = decoration(id);
  return item?.level === level && (!item.unique ||
    !room.positions.some((pos,i) => i !== index && pos[level]?.id === id));
}

export function ownedArtwork(records: Release[], id?: string) {
  return records.find(r => r.id === id && r.status === 'Owned' && !r.deletedAt);
}

// Derive display state from the current library without silently rewriting saved preferences.
export function visibleRoom(config: RoomConfig, records: Release[]): RoomConfig {
  const positions = config.positions.map(pos => pos.upper?.id === 'album' && !ownedArtwork(records, pos.upper.releaseId)
    ? { ...pos, upper:null } : pos);
  return { ...config, positions };
}
