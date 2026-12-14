import { error } from '@sveltejs/kit';
import { auth } from './auth.ts';
import { pool,type Db } from './db.ts';
import { digest } from './cache.ts';
import { z } from 'zod';

import {normalizeName,usernamePattern} from '../room/credentials.ts';
export const handle=z.string().transform(normalizeName).pipe(z.string().regex(usernamePattern));
export async function identity(request:Request) {
  const session=await auth().api.getSession({headers:request.headers,query:{disableCookieCache:true,disableRefresh:true}});
  return session?.user.emailVerified ? {id:session.user.id,fresh:Date.now()-session.session.createdAt.getTime()<600000} : null;
}
export async function requireUser(request:Request,fresh=false) {
  const user=await identity(request);
  if(!user) error(401,'Please sign in first.');
  if(fresh && !user.fresh) error(403,'Sign out and log back in before changing account security.');
  return user.id;
}
export const blocked=`exists(select 1 from relationships b where b.kind='block'
  and ((b.actor=$1 and b.target=p.id) or (b.target=$1 and b.actor=p.id)))`;

export async function roomAccess(request:Request,url:URL,entry?:string) {
  const actor=(await identity(request))?.id??null;
  const name=url.searchParams.get('room');
  const filter=entry!==undefined?'p.id=(select owner from entries where id=$2 and (deleted_at is null or owner=$1))':
    name?'p.username=$2':'p.id=$2';
  const row=(await pool.query(`select p.* from profiles p join "user" u on p.id=u.id
    where ${filter} and (p.id=$1 or (u."emailVerified" and not p.private and not ${blocked}))`,
    [actor,entry??(name||actor)])).rows[0];
  if(!row) error(404,'Room unavailable or private.');
  return {row,actor,self:actor===row.id};
}

export async function budget(category:string,subject:string,max:number,seconds:number,db:Db=pool) {
  const {rows}=await db.query(`insert into throttles values($1,now()+$2*interval '1 second',1)
    on conflict(key) do update set hits=case when throttles.until_at<now() then 1 else throttles.hits+1 end,
    until_at=case when throttles.until_at<now() then excluded.until_at else throttles.until_at end returning hits`,
    [digest(category+':'+subject),seconds]);
  if(rows[0].hits>max) error(429,'Too many attempts. Please try again later.');
  if(Math.random()<.01) await db.query('delete from throttles where until_at<now()');
}
