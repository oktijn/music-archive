import { error } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types';
import { pool,transaction } from '#lib/server/db.ts';
import { roomAccess,requireUser,handle } from '#lib/server/access.ts';
import { roomSchema,profileSchema,picture } from '#lib/server/room.ts';
import { defaultRoom } from '#lib/room/configuration.ts';
import { validOrder } from '#lib/room/modules.ts';
import { boundedBytes } from '#lib/server/artwork/storage.ts';

export const GET:RequestHandler=async({request,url})=>{
  const {actor,self,row:p}=await roomAccess(request,url);
  const stats=(await pool.query(`select
    count(*) filter(where kind='follow' and actor=$1)::int following,
    count(*) filter(where kind='follow' and target=$1)::int followers,
    count(*) filter(where kind='like' and target=$1)::int likes,
    count(*) filter(where actor=$2 and kind='like')>0 liked,
    count(*) filter(where actor=$2 and kind='follow')>0 follows,
    count(*) filter(where target=$2 and kind='follow')>0 "followsYou"
    from relationships where (actor=$1 or target=$1)`,[p.id,actor])).rows[0];
  return Response.json({self,...stats,config:p.room||defaultRoom(),revision:self?String(p.revision):'',
    modules:self?p.modules:p.modules.filter((m:string)=>!['notes','listening'].includes(m)),
    profile:{username:p.username,displayName:p.display_name,bio:p.bio,picture:p.picture,
      private:p.private,followers:p.followers,following:p.following,statsUser:self?p.stats_user||'':''}});
};

const schema=z.strictObject({config:roomSchema,modules:z.array(z.string()).refine(validOrder),
  profile:profileSchema.extend({username:handle,bio:z.string().max(2500),followers:z.boolean(),following:z.boolean(),
    private:z.boolean(),statsUser:z.string().regex(/^[\w.-]{0,64}$/)})});

export const PUT:RequestHandler=async({request})=>{
  const actor=await requireUser(request);
  const bytes=await boundedBytes(request.body,3*1024*1024).catch(()=>null);
  if(!bytes) error(413,'Oversized settings.');
  const result=schema.safeParse(await new Response(new Uint8Array(bytes)).json().catch(()=>null));
  if(!result.success) error(400,'Check username, profile and room choices.');
  const {config,profile:p,modules}=result.data;
  try {
    await transaction(async db=>{
      const current=(await db.query('select * from profiles where id=$1 for update',[actor])).rows[0];
      if(String(current.revision)!==request.headers.get('if-match')) error(409,'Room changed. Reload before saving.');
      for(const slot of config.positions) {
        if(slot.upper?.id==='album' && !(await db.query(`select 1 from entries where owner=$1 and id=$2 and status='Owned' and deleted_at is null`,
          [actor,slot.upper.releaseId])).rowCount) error(409,'Choose an owned release.');
      }
      const avatar=p.picture && p.picture!==current.picture ?
        await picture(p.picture).catch(()=>error(400,'Choose a valid still portrait.')) : p.picture;
      await db.query(`update profiles set room=$2,modules=$3,username=$4,bio=$5,picture=$6,display_name=$7,
        private=$8,followers=$9,following=$10,stats_user=$11,revision=revision+1 where id=$1`,
        [actor,config,modules,p.username,p.bio,avatar,p.displayName,p.private,p.followers,p.following,p.statsUser||null]);
      if(p.username!==current.username) await db.query('update "user" set name=$2 where id=$1',[actor,p.username]);
    });
  } catch(e) {
    if((e as {code?:string}).code==='23505') error(409,'Username already taken.');
    throw e;
  }
  return Response.json({ok:true});
};
