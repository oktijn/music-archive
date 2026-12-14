import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { z } from 'zod';
import { auth,origin,providers } from '#lib/server/auth.ts';
import { pool,transaction } from '#lib/server/db.ts';
import { budget,handle,identity,requireUser } from '#lib/server/access.ts';

export const GET:RequestHandler=async({request,params})=>{
  if(params.action==='session') {
    const actor=await identity(request);
    const user=actor?(await pool.query('select id,username,imported,score from profiles where id=$1',[actor.id])).rows[0]:null;
    const methods=actor?(await pool.query('select "providerId" provider from account where "userId"=$1',[actor.id])).rows:[];
    return Response.json({user,methods,providers});
  }
  if(providers.some(provider=>params.action==='callback/'+provider)) return auth().handler(request);
  error(404,'Unknown authentication request.');
};

const password=z.string().min(12).max(128);
const email=z.email().max(254).toLowerCase();
const provider=z.enum(['google','spotify']);
const schema=z.discriminatedUnion('action',[
  z.object({action:z.literal('register'),name:handle,email,password}),
  z.object({action:z.literal('login'),login:z.string().trim().min(1).max(254).toLowerCase(),password:z.string().max(128)}),
  z.object({action:z.enum(['forgot','resend']),email}),
  z.object({action:z.literal('verify'),token:z.string().min(12).max(4096)}),
  z.object({action:z.literal('reset'),token:z.string().min(12).max(256),password}),
  z.object({action:z.literal('change'),current:z.string().max(128),password}),
  z.object({action:z.literal('delete'),confirmation:z.literal('DELETE'),password:z.string().max(128).optional()}),
  z.object({action:z.enum(['social','connect']),provider,returnTo:z.string().regex(/^\/(?:u\/[a-z0-9_]+\/?|)(?:collection|wishlist|overview)?$/)}),
  z.object({action:z.literal('disconnect'),provider}),
  z.object({action:z.literal('logout')})
]);

// Only forward documented inputs. Keep bearer tokens and provider data out of JSON responses.
export const POST:RequestHandler=async({request,params,getClientAddress})=>{
  if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>12000)
    error(400,'Use a small JSON request.');
  const input=schema.safeParse({...await request.json().catch(()=>({})),action:params.action});
  if(!input.success) error(400,'Check username, email and password requirements.');
  const data=input.data;
  const ip=getClientAddress();
  await budget('auth:'+data.action,ip,data.action==='login'?20:10,300);
  const post=(path:string,body:object)=>auth().handler(new Request(origin+'/api/auth/'+path,{
    method:'POST',headers:{origin,'content-type':'application/json',cookie:request.headers.get('cookie')||''},body:JSON.stringify(body)
  }));
  function response(result:Response,value:object={ok:true}) {
    if(!result.ok) error(400,'Check the details or request a new link. Sign in again for security changes.');
    const headers=new Headers();
    for(const c of result.headers.getSetCookie()) headers.append('set-cookie',c);
    return Response.json(value,{headers});
  }
  switch(data.action) {
    case 'register': {
      await budget('signup',data.email,4,3600);
      if((await pool.query('select 1 from profiles where username=$1',[data.name])).rowCount) error(409,'Username unavailable.');
      const result=await post('sign-up/email',{email:data.email,name:data.name,password:data.password});
      if(!result.ok && result.status>=500) error(503,'Registration unavailable.');
      return Response.json({ok:true});
    }
    case 'login': {
      const identifier=data.login.includes('@')?data.login:
        (await pool.query('select email from "user" u join profiles p on p.id=u.id where p.username=$1',[data.login])).rows[0]?.email;
      await budget('login',identifier||data.login,7,300);
      const result=await post('sign-in/email',{email:identifier||'missing@invalid.invalid',password:data.password});
      if(!result.ok || !identifier) error(401,'Check your credentials and verify your email before signing in.');
      return response(result);
    }
    case 'resend': case 'forgot':
      await budget('mail',data.email,6,1800);
      await post(data.action==='resend'?'send-verification-email':'request-password-reset',{email:data.email});
      return Response.json({ok:true});
    case 'verify': {
      await budget('verify',data.token,1,3600);
      const target=new URL(origin+'/api/auth/verify-email');
      target.searchParams.set('token',data.token);
      return response(await auth().handler(new Request(target)));
    }
    case 'reset':return response(await post('reset-password',{token:data.token,newPassword:data.password}));
    case 'logout':return response(await post('sign-out',{}));
    case 'change':
      await requireUser(request,true);
      return response(await post('change-password',{currentPassword:data.current,newPassword:data.password,revokeOtherSessions:true}));
    case 'delete': {
      const actor=await requireUser(request,true);
      if(!data.password && (await pool.query('select 1 from account where "userId"=$1 and "providerId"=\'credential\'',[actor])).rowCount)
        error(400,'Enter your current password.');
      const result=await post('delete-user',{password:data.password||undefined});
      if(result.ok) await pool.query('select discard_unused_metadata()');
      return response(result);
    }
    case 'social':case 'connect': {
      if(!providers.includes(data.provider)) error(400,'Provider is not configured.');
      if(data.action==='connect') await requireUser(request,true);
      const result=await post(data.action==='connect'?'link-social':'sign-in/social',{
        provider:data.provider,callbackURL:origin+data.returnTo,errorCallbackURL:origin+data.returnTo+'?signin=failed',disableRedirect:true
      });
      const value=await result.json();
      return response(result,{url:value.url});
    }
    case 'disconnect': {
      const actor=await requireUser(request,true);
      return transaction(async db=>{
        await db.query('select id from profiles where id=$1 for update',[actor]);
        const methods=(await db.query('select id,"providerId" provider from account where "userId"=$1',[actor])).rows;
        const id=methods.find(m=>m.provider===data.provider)?.id;
        if(!id || !methods.some(m=>m.provider!==data.provider && (m.provider==='credential'||providers.includes(m.provider))))
          error(400,'Keep at least one sign-in method.');
        return response(await post('unlink-account',{accountId:id}));
      });
    }
  }
};
