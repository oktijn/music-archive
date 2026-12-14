import type { RoomConfig,Profile } from './configuration.ts';
import type { Module } from './modules.ts';
import type { Score } from '../music/game.ts';
export interface Account extends Profile {
  username:string; bio:string; followers:boolean; following:boolean; private:boolean; statsUser:string;
}
export interface Setup {config:RoomConfig;profile:Account;modules:Module[]}
export interface RoomData extends Setup {
  revision:string; self:boolean; followers:number; following:number; likes:number;
  follows:boolean; followsYou:boolean; liked:boolean;
}
export interface Session {
  user:{id:string;username:string;imported:boolean;score:Score|null}|null;
  localMail:boolean;methods:{provider:string}[];providers:string[];
}
export const reasons=['Harassment','Impersonation','Spam','Inappropriate content','Other'] as const;
