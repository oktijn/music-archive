import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

import {pool} from './db.ts';
import {digest} from './cache.ts';

export const linkLifetime={verify:3600,reset:1800};
export type LinkKind=keyof typeof linkLifetime;
export const linkKey=(kind:LinkKind,token:string)=>digest(kind+':'+token);

export async function deliverLink(kind:LinkKind,user:{id:string;email:string},token:string,origin:string){
  const expires=new Date(Date.now()+linkLifetime[kind]*1000);
  await pool.query("delete from auth_links where expires_at < now()-interval '7 days'");
  await pool.query(`insert into auth_links(fingerprint,kind,subject,expires_at) values($1,$2,$3,$4)
    on conflict(fingerprint) do nothing`,[linkKey(kind,token),kind,user.id,expires]);
  await send({to:user.email,subject:kind==='verify'?'Verify your Music Archive email':'Set your Music Archive password',
    url:origin+'/#'+kind+'='+encodeURIComponent(token),expiresAt:expires.toISOString(),validForMinutes:linkLifetime[kind]/60});
}

export interface Letter {to:string;subject:string;url:string;expiresAt:string;validForMinutes:number}
export async function send(letter:Letter) {
  const {MAIL_MODE,RESEND_API_KEY,MAIL_FROM}=process.env;
  if (MAIL_MODE==='resend' && RESEND_API_KEY && MAIL_FROM) {
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:MAIL_FROM,to:[letter.to],subject:letter.subject,
        text:letter.subject+'\n\n'+letter.url+'\n\nThis link is valid for '+letter.validForMinutes+' minutes.\n\nIgnore this email if you did not request it.'})
    });
    if(!response.ok) throw Error('Delivery failed');
    return;
  }
  if (MAIL_MODE && MAIL_MODE!=='local') throw Error('Mail service not configured');
  await mkdir('.local/mail',{recursive:true});
  await writeFile('.local/mail/'+Date.now()+'-'+randomUUID()+'.json',JSON.stringify(letter,null,2),{flag:'wx',mode:0o600});
}
