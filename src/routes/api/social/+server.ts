import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { pool,transaction } from '#lib/server/db.ts';
import { blocked,budget,handle,requireUser,roomAccess } from '#lib/server/access.ts';
import { reasons } from '#lib/room/account.ts';

export const GET:RequestHandler=async({request,url})=>{
  const list=url.searchParams.get('list');
  const after=url.searchParams.get('after')||'';
  if(list==='blocked') {
    const actor=await requireUser(request);
    return Response.json((await pool.query(`select username from profiles join relationships on profiles.id=target
      where kind='block' and actor=$1 and username>$2 order by username limit 21`,[actor,after])).rows);
  }
  if(list!=='following' && list!=='followers') error(400,'Unknown list.');
  const {actor,self,row}=await roomAccess(request,url);
  if(!self && !row[list]) error(403,'Private list.');
  const [from,to]=list==='following'?['actor','target']:['target','actor'];
  const result=await pool.query(`select p.username from relationships r join profiles p on p.id=r.${to}
    where r.${from}=$2 and r.kind='follow' and not ${blocked} and (not p.private or p.id=$1)
    and p.username>$3 order by p.username limit 21`,[actor,row.id,after]);
  return Response.json(result.rows);
};

const input=z.discriminatedUnion('action',[
  z.object({action:z.enum(['like','follow','block']),username:handle,on:z.boolean()}),
  z.object({action:z.literal('report'),username:handle,reason:z.enum(reasons),details:z.string().trim().max(1500)})
]);

export const POST:RequestHandler=async({request})=>{
  const actor=await requireUser(request);
  const parsed=input.safeParse(await request.json().catch(()=>null));
  if(!parsed.success) error(400,'Invalid action.');
  const data=parsed.data;
  await budget(data.action,actor,data.action==='report'?4:60,3600);
  await transaction(async db=>{
    const target=(await db.query('select id from profiles where username=$1',[data.username])).rows[0]?.id;
    if(!target||target===actor) error(400,'Choose a different account.');
    await db.query('select id from profiles where id in ($1,$2) order by id for update',[actor,target]);
    const p=(await db.query(`select p.private, ${blocked} blocked from profiles p join "user" u on p.id=u.id
      where p.id=$2 and p.username=$3 and u."emailVerified"`,[actor,target,data.username])).rows[0];
    if(!p || (data.action!=='block' && (p.private||p.blocked))) error(404,'Room unavailable.');
    if(data.action==='report') {
      await db.query('insert into reports(actor,target,reason,details) values($1,$2,$3,$4)',[actor,target,data.reason,data.details]);
      return;
    }
    const args=[actor,target,data.action];
    if(!data.on) await db.query('delete from relationships where actor=$1 and target=$2 and kind=$3',args);
    else {
      if(data.action==='block') await db.query(`delete from relationships where kind<>'block'
        and ((actor=$1 and target=$2) or (actor=$2 and target=$1))`,[actor,target]);
      await db.query('insert into relationships(actor,target,kind) values($1,$2,$3) on conflict do nothing',args);
    }
  });
  return Response.json({ok:true});
};
