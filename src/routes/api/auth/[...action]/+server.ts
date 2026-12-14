import {error} from '@sveltejs/kit';
import type {RequestHandler} from './$types';
import {z} from 'zod';
import {auth,origin,providers} from '#lib/server/auth.ts';
import {pool,transaction} from '#lib/server/db.ts';
import {budget,handle,identity,requireUser} from '#lib/server/access.ts';
import {emailIssue,passwordIssue,usernameIssue,normalizeName} from '#lib/room/credentials.ts';
import {redeem,requestLetter} from '#lib/server/recovery.ts';

export const GET:RequestHandler=async({request,params})=>{
  if(params.action==='session'){
    const actor=await identity(request);
    const user=actor?(await pool.query('select id,username,imported,score from profiles where id=$1',[actor.id])).rows[0]:null;
    const methods=actor?(await pool.query('select "providerId" provider from account where "userId"=$1',[actor.id])).rows:[];
    return Response.json({user,methods,providers,localMail:!process.env.MAIL_MODE||process.env.MAIL_MODE==='local'});
  }
  if(providers.some(provider=>params.action==='callback/'+provider))return auth().handler(request);
  error(404,'Unknown authentication request.');
};

const password=z.string().refine(value=>!passwordIssue(value));
const email=z.string().trim().toLowerCase().refine(value=>!emailIssue(value));
const provider=z.enum(['google','spotify']);
const login=z.string().min(1).max(254).transform(normalizeName);
const schema=z.discriminatedUnion('action',[
  z.object({action:z.literal('available'),name:handle}),
  z.object({action:z.literal('register'),name:handle,email,password}),
  z.object({action:z.literal('login'),login,password:z.string().min(1)}),
  z.object({action:z.literal('forgot'),email}),
  z.object({action:z.literal('resend'),login}),
  z.object({action:z.literal('verify'),token:z.string().max(4096)}),
  z.object({action:z.literal('reset'),token:z.string().max(4096),password}),
  z.object({action:z.literal('logout')}),
  z.object({action:z.literal('change'),current:z.string(),password}),
  z.object({action:z.literal('delete'),confirmation:z.literal('DELETE'),password:z.string().optional()}),
  z.object({action:z.enum(['social','connect']),provider,returnTo:z.string().regex(/^\/(?:u\/[a-z0-9_-]{3,24}(?:\/|$))?(?:collection|wishlist|overview)?$/)}),
  z.object({action:z.literal('disconnect'),provider})
]);

async function address(value:string):Promise<string|undefined>{
  if(value.includes('@'))return value.trim().toLowerCase();
  return (await pool.query('select email from "user" u join profiles p on p.id=u.id where p.username=$1',[value])).rows[0]?.email;
}

// Forward only documented inputs. Never return bearer tokens or upstream error bodies.
export const POST:RequestHandler=async({request,params,getClientAddress})=>{
  if(request.headers.get('content-type')!=='application/json'||Number(request.headers.get('content-length'))>12000)
    error(400,'Use a small JSON request.');
  const ip=getClientAddress();
  const action=params.action;
  if(!schema.options.some(option=>option.shape.action.safeParse(action).success))error(400,'Unknown authentication request.');
  await budget('auth:'+action,ip,action==='login'?20:action==='available'?45:10,300);
  const raw={...await request.json().catch(()=>({})),action};
  const input=schema.safeParse(raw);
  if(!input.success){
    if(['register','reset','change'].includes(action)&&typeof raw.password==='string'&&passwordIssue(raw.password))
      error(400,passwordIssue(raw.password));
    if(action==='register' && typeof raw.name==='string'&&usernameIssue(raw.name))error(400,usernameIssue(raw.name));
    if(['register','forgot'].includes(action))error(400,'Enter a valid email address.');
    error(400,'Check the required fields and try again.');
  }
  const data=input.data;
  const post=(path:string,body:object)=>auth().handler(new Request(origin+'/api/auth/'+path,{
    method:'POST',headers:{origin,'content-type':'application/json',cookie:request.headers.get('cookie')||''},body:JSON.stringify(body)
  }));
  function response(result:Response,value:object={ok:true}){
    if(result.status===429)error(429,'Too many attempts. Try again later.');
    if(result.status>=500)error(503,'The sign-in service is temporarily unavailable.');
    if(!result.ok)error(400,action==='change'||action==='delete'
      ?'Check your current password and sign in again before trying this change.'
      :'Could not complete the request. Sign in again and retry.');
    const headers=new Headers();
    for(const c of result.headers.getSetCookie())headers.append('set-cookie',c);
    return Response.json(value,{headers});
  }
  switch(data.action){
    case 'available':
    case 'register':{
      const used=!!(await pool.query('select 1 from profiles where username=$1',[data.name])).rowCount;
      if(data.action==='available')return Response.json({available:!used});
      if(used)error(409,'Username is already taken.');
      await budget('signup',data.email,4,3600);
      const result=await post('sign-up/email',{email:data.email,name:data.name,password:data.password});
      if(!result.ok){
        if((await pool.query('select 1 from profiles where username=$1',[data.name])).rowCount)error(409,'Username is already taken.');
        error(503,'Registration could not finish. Check your email or try again later.');
      }
      return Response.json({ok:true});
    }
    case 'login':{
      const identifier=await address(data.login);
      await budget('login',identifier||data.login,7,300);
      const result=await post('sign-in/email',{email:identifier||'missing@invalid.invalid',password:data.password});
      if(!result.ok||!identifier){
        const code=(await result.json().catch(()=>null))?.code;
        // Better Auth verifies the password before it reports an unverified address.
        if(identifier&&code==='EMAIL_NOT_VERIFIED')error(403,'Verify your email address before signing in.');
        if(result.status===429||result.status>=500)return response(result);
        error(401,'Incorrect username, email or password. Try again or reset your password.');
      }
      return response(result);
    }
    case 'resend':case 'forgot':{
      const to=data.action==='forgot'?data.email:await address(data.login);
      await budget('mail',to??('login' in data?data.login:''),6,1800);
      if(to)await requestLetter(to,data.action==='resend');
      return Response.json({ok:true});
    }
    case 'verify':case 'reset':return redeem(data);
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
