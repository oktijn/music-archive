import {createContext} from 'svelte';
import type {RoomData,Session} from '../room/account.ts';

export type Mode='login'|'register'|'forgot'|'reset'|'verify';
export interface Prompt {mode:Mode;reason?:string;token?:string}
interface Platform {
  session:Session;
  room:RoomData;
  prompt:(mode:Mode,reason?:string)=>void;
  settings:()=>void;
  reload:()=>Promise<void>;
  signOut:()=>Promise<void>;
}
export const [platform,provide]=createContext<Platform>();

export class RequestError extends Error {
  status:number;
  constructor(status:number,message:string){super(message);this.status=status}
}

export async function api<T=void>(path:string,body?:object,method=body?'POST':'GET',headers:Record<string,string>={}):Promise<T>{
  const response=await fetch('/api/'+path,{method,signal:AbortSignal.timeout(20000),headers:{accept:'application/json','content-type':'application/json',...headers},
    body:body?JSON.stringify(body):undefined}).catch(()=>{throw new RequestError(0,'Cannot reach the archive. Check the connection and try again.')});
  const result=response.status===204?null:await response.json().catch(()=>null);
  if(!response.ok) throw new RequestError(response.status,result?.message || 'Archive unavailable. Please try again.');
  return result;
}
export async function connect(provider:string,link=false) {
  const {url}=await api<{url:string}>('auth/'+(link?'connect':'social'),{provider,returnTo:location.pathname});
  if(new URL(url).protocol!=='https:') throw Error('Invalid sign-in destination.');
  location.assign(url);
}
