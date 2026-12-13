import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';

export interface Letter {to:string;subject:string;url:string}
export async function send(letter:Letter) {
  const {MAIL_MODE,RESEND_API_KEY,MAIL_FROM}=process.env;
  if (MAIL_MODE==='resend' && RESEND_API_KEY && MAIL_FROM) {
    const response=await fetch('https://api.resend.com/emails',{
      method:'POST',signal:AbortSignal.timeout(10000),
      headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:MAIL_FROM,to:[letter.to],subject:letter.subject,
        text:letter.subject+'\n\n'+letter.url+'\n\nIgnore this email if you did not request it.'})
    });
    if(!response.ok) throw Error('Delivery failed');
    return;
  }
  if (MAIL_MODE && MAIL_MODE!=='local') throw Error('Mail service not configured');
  await mkdir('.local/mail',{recursive:true});
  await writeFile('.local/mail/'+Date.now()+'-'+randomUUID()+'.json',JSON.stringify(letter,null,2),{flag:'wx',mode:0o600});
}
