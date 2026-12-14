import {error} from '@sveltejs/kit';
import {auth,origin} from './auth.ts';
import {pool} from './db.ts';
import {linkKey} from './mail.ts';

type Link={action:'verify';token:string}|{action:'reset';token:string;password:string};

export async function requestLetter(email:string,verificationOnly=false){
  const user=(await pool.query('select "emailVerified" from "user" where email=$1',[email])).rows[0];
  const verification=verificationOnly||user?.emailVerified===false;
  const path=verification?'send-verification-email':'request-password-reset';
  const result=await auth().handler(new Request(origin+'/api/auth/'+path,{
    method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({email})
  }));
  if(result.status===429)error(429,'Too many email requests. Please try again later.');
  if(result.status>=500)error(503,'Email delivery is temporarily unavailable. Please try again later.');
}

function validate(data:Link){
  if(data.action==='verify'){
    const url=new URL(origin+'/api/auth/verify-email');
    url.searchParams.set('token',data.token);
    return auth().handler(new Request(url));
  }
  return auth().handler(new Request(origin+'/api/auth/reset-password',{
    method:'POST',headers:{origin,'content-type':'application/json'},
    body:JSON.stringify({token:data.token,newPassword:data.password})
  }));
}

export async function redeem(data:Link){
  const key=linkKey(data.action,data.token);
  const title=data.action==='verify'?'verification':'password';
  const expired='This '+title+' link has expired. Request a fresh link.';
  const used='This '+title+' link was already used. Sign in or request another link.';
  if(!/^[\w.-]{12,4096}$/.test(data.token))error(400,'This link is invalid. Open the complete link in your latest email.');
  // Claim once across tabs. Better Auth still has to verify the token and complete the operation.
  const claim=(await pool.query(`update auth_links set used_at=now() where fingerprint=$1
    and used_at is null and expires_at>now() returning subject`,[key])).rows[0];
  if(!claim){
    const previous=(await pool.query('select used_at from auth_links where fingerprint=$1',[key])).rows[0];
    if(previous)error(previous.used_at?409:410,previous.used_at?used:expired);
  }
  let complete=false;
  try{
    const result=await validate(data);
    if(!result.ok){
      const code=(await result.json().catch(()=>null))?.code;
      if(code==='TOKEN_EXPIRED')error(410,expired);
      if(result.status===429)error(429,'Too many attempts. Please try again later.');
      if(result.status>=500)error(503,'Service unavailable. Try this link again shortly.');
      error(400,'This '+title+' link is invalid. Request a new one and use the complete link in the latest email.');
    }
    complete=true;
  }finally{
    if(!complete&&claim)await pool.query('update auth_links set used_at=null where fingerprint=$1',[key]);
  }
  if(claim)await pool.query('update auth_links set used_at=now() where subject=$1 and kind=$2 and used_at is null',[claim.subject,data.action]);
  if(data.action==='verify'&&claim){
    const owner=(await pool.query(`select u.email from "user" u join profiles p on p.id=u.id
      where u.id=$1 and u."emailVerified" and p.imported`,[claim.subject])).rows[0];
    if(owner){
      try{await requestLetter(owner.email);return Response.json({setup:'sent'})}
      catch{return Response.json({setup:'retry'})}
    }
  }
  return Response.json({ok:true});
}
