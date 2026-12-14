import {randomBytes} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const origin='http://127.0.0.1:5187';
if(!process.env.DATABASE_URL?.endsWith('/archive_test')||process.env.MAIL_MODE!=='local'||process.env.BETTER_AUTH_URL!==origin)
  throw Error('Use an isolated test database and local mailbox on port 5187.');
export const random=()=>randomBytes(18).toString('hex');

export function letter(to:string,kind:string){
  const found=readdirSync('.local/mail').filter(f=>f.endsWith('.json')).sort().reverse()
    .map(f=>JSON.parse(readFileSync('.local/mail/'+f,'utf8'))).find(m=>m.to===to&&m.url.includes('#'+kind+'='));
  if(!found)throw Error('Missing local test message');
  return {token:decodeURIComponent(found.url.split('#'+kind+'=')[1])};
}
export function visitor(){
  let cookie='';
  return async function api(path:string,body?:object,status=200,method=body?'POST':'GET',headers={}){
    const res=await fetch(origin+'/api/'+path,{method,headers:{cookie,origin,'content-type':Buffer.isBuffer(body)?'image/png':'application/json',accept:'application/json',...headers},
      body:Buffer.isBuffer(body)?new Uint8Array(body):body?JSON.stringify(body):undefined});
    assert.equal(res.status,status,method+' '+path.split('?')[0]+' returned '+res.status+' expected '+status);
    if(res.headers.getSetCookie().length){
      const cookies=res.headers.getSetCookie();
      if(path==='auth/login')assert(cookies.some(c=>/httponly/i.test(c)&&/samesite=lax/i.test(c)));
      cookie=cookies.map(c=>c.split(';')[0]).join('; ');
    }
    const value=await res.json().catch(()=>({}));
    if(path.startsWith('auth/'))assert(!value.token&&!value.session);
    return value;
  };
}
