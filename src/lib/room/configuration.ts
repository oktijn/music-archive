import { decoration, type floors, type walls, type Level } from './catalogue.ts';
import type { Release } from '../music/release.ts';

export type Placement = { id: string; releaseId?: string };
export type Position = Record<Level, Placement | null>;
export interface RoomConfig {
  trim?: import('./modules.ts').Trim;
  version: 1;
  wall: keyof typeof walls;
  floor: keyof typeof floors;
  view: string;
  open: boolean;
  positions: Position[];
}
export interface Profile { displayName:string; picture:string|null }
export const blankProfile = ():Profile => ({displayName:'',picture:null});
export interface Preferences {config:RoomConfig;profile:Profile}
export interface RoomSnapshot extends Preferences { revision: string }
export function changed(a:Preferences, b:Preferences) {
  return JSON.stringify(a.config) !== JSON.stringify(b.config) ||
    a.profile.displayName.trim() !== b.profile.displayName.trim() || a.profile.picture !== b.profile.picture;
}

export function defaultRoom(): RoomConfig {
  return {
    version:1, wall:'white', floor:'concrete', view:'view1', open:false,
    positions:[
      { upper:{id:'window'}, lower:{id:'couch1'} },
      { upper:null, lower:null },
      { upper:null, lower:{id:'plant1'} },
      { upper:null, lower:{id:'sofa3'} }
    ]
  };
}

export function compatible(room: RoomConfig, index: number, level: Level, id: string, releaseId?:string) {
  const item = decoration(id);
  return item?.level === level && !room.positions.some((pos,i) => {
    const other = pos[level];
    return index !== i && other?.id === id && (id !== 'album' || releaseId === other.releaseId);
  });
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
