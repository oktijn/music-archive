import {createContext} from 'svelte';
import type {RoomData,Session} from '../room/account.ts';

export type Mode='login'|'register'|'forgot'|'resend'|'reset'|'verify';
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

export async function api<T=void>(path:string,body?:object,method=body?'POST':'GET',headers:Record<string,string>={}):Promise<T>{
  const response=await fetch('/api/'+path,{method,headers:{accept:'application/json','content-type':'application/json',...headers},
    body:body?JSON.stringify(body):undefined});
  const result=response.status===204?null:await response.json().catch(()=>null);
  if(!response.ok) throw Error(result?.message || 'Archive unavailable. Please try again.');
  return result;
}
export async function connect(provider:string,link=false) {
  const {url}=await api<{url:string}>('auth/'+(link?'connect':'social'),{provider,returnTo:location.pathname});
  if(new URL(url).protocol!=='https:') throw Error('Invalid sign-in destination.');
  location.assign(url);
}
