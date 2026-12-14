import {randomBytes} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {blankRelease} from '../src/lib/music/release.ts';
import {initialScore,scoreAfter} from '../src/lib/music/game.ts';

const origin='http://127.0.0.1:5187';
if(!process.env.DATABASE_URL?.endsWith('/archive_test')||process.env.MAIL_MODE!=='local'||process.env.BETTER_AUTH_URL!==origin)
  throw Error('Use an isolated test database and local mailbox on port 5187.');
const random=()=>randomBytes(18).toString('hex');
const pass=random();
function letter(to:string,kind:string){
  const found=readdirSync('.local/mail').filter(f=>f.endsWith('.json')).sort().reverse()
    .map(f=>JSON.parse(readFileSync('.local/mail/'+f,'utf8'))).find(m=>m.to===to&&m.url.includes('#'+kind+'='));
  if(!found)throw Error('Missing local test message');
  return {token:decodeURIComponent(found.url.split('#'+kind+'=')[1])};
}
function visitor(){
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
async function account(){
  const api=visitor(),name='probe_'+random().slice(0,10),email=name+'@archive.test';
  await api('auth/register',{name,email,password:pass});
  await api('auth/login',{login:name,password:pass},401);
  const proof=letter(email,'verify');
  await api('auth/verify',proof);
  await api('auth/verify',proof,429);
  await api('auth/login',{login:name,password:pass});
  assert.equal((await api('auth/session')).user.username,name);
  return {api,name,email};
}
const guest=visitor();
const a=await account(),b=await account();
await guest('auth/register',{name:a.name,email:b.email,password:pass},409);
await guest('social',{action:'like',username:a.name,on:true},401);
await guest('library',{},401);
await a.api('auth/logout',{},403,'POST',{origin:'http://invalid.test'});
const route='?room='+a.name;
const png=await sharp({create:{width:160,height:160,channels:3,background:'#53768a'}}).png().toBuffer();
const prefs=await a.api('room');
const setup={profile:{...prefs.profile,statsUser:'example',bio:'**Text** <script>bad</script>',picture:'data:image/png;base64,'+png.toString('base64')},
  config:{...prefs.config,trim:'moulding'},modules:['vector','game','profile']};
const save=async(body:object,status=200,revision?:string)=>
  a.api('room',body,status,'PUT',{'if-match':revision??(await a.api('room')).revision});
await save({...setup,modules:['profile','vector']},400);
await save({...setup,profile:{...setup.profile,picture:'data:image/png;base64,AAAA'}},400);
await save({...setup,profile:{...setup.profile,username:b.name}},409);
await save(setup);
await save(setup,409,prefs.revision);
const pub=await guest('room'+route);
assert(!pub.self&&!pub.profile.statsUser&&pub.profile.picture.startsWith('data:image/webp'));
assert.deepEqual(pub.modules,setup.modules);
assert.equal(pub.config.trim,'moulding');
console.log('Verified registration, verification replay prevention, cookies, origin, guest controls and settings');
const data={...blankRelease('Owned'),artist:'Sample',title:'One',format:'CD',acquired:'2025-01-01',value:42};
await a.api('library',{action:'add',data},204);
const {records:[entry],versions}=await a.api('library');
const action=(action:string)=>({action,original:entry});
await b.api('library'+route,action('trash'),409);
assert.equal((await b.api('library')).records.length,0);
const {records:[redacted]}=await guest('library'+route);
assert(redacted.acquired===null&&redacted.value===null);
const art='artwork?id='+entry.id+'&v='+versions[entry.id];
await b.api(art,png,409);
await a.api(art,Buffer.from('<html>'),422);
await a.api(art,png);
await a.api(art,png,409);
await guest(art);
await a.api('library',action('trash'),204);
await guest(art,undefined,404);
await a.api('library',{action:'restore',original:(await a.api('library')).records[0]},204);
const score=scoreAfter(initialScore(),2,true);
await a.api('game',score,204,'PUT');
assert.deepEqual((await a.api('auth/session')).user.score,score);
assert.equal((await b.api('auth/session')).user.score,null);
console.log('Verified collection isolation, redaction, trash, restore, uploads and game isolation');
type Account=Awaited<ReturnType<typeof account>>;
const social=(actor:Account,action:string,target:Account,on=true,status=200)=>actor.api('social',{action,username:target.name,on},status);
await social(a,'like',a,true,400);
await social(a,'follow',a,true,400);
await social(a,'follow',b);
assert((await b.api('room'+route)).followsYou);
await social(b,'follow',a);
await social(b,'follow',a,false);
await social(b,'follow',a);
await social(b,'like',a);await social(b,'like',a);
assert.equal((await guest('room'+route)).likes,1);
await social(b,'like',a,false);
await social(b,'like',a);
await b.api('social',{action:'report',username:a.name,reason:'Spam',details:'Automated local test'});
assert.deepEqual(await guest('social'+route+'&list=followers'),[{username:b.name}]);
setup.profile.followers=false;
await save(setup);
await guest('social'+route+'&list=followers',undefined,403);
await guest('social'+route+'&list=following');
setup.profile.private=true;
await save(setup);
for(const client of [guest,b.api]){
  for(const path of ['room'+route,'library'+route,art,'tracks?id='+entry.id])await client(path,undefined,404);
}
setup.profile.private=false;setup.profile.followers=true;
await save(setup);
await social(a,'block',b);
for(const path of ['room'+route,'library'+route,art,'tracks?id='+entry.id,'social'+route+'&list=followers'])await b.api(path,undefined,404);
await social(b,'like',a,true,404);
assert.equal((await a.api('room')).likes,0);
assert.deepEqual(await a.api('social?list=blocked'),[{username:b.name}]);
await social(a,'block',b,false);
await social(b,'follow',a);
setup.profile.username=a.name+'_new';
await save(setup);
assert((await b.api('room?room='+setup.profile.username)).follows);
console.log('Verified follow back, lists, privacy, likes, reports, blocks and stable renamed identity');
await a.api('auth/logout',{});
assert(!(await a.api('auth/session')).user);
await guest('auth/forgot',{email:a.email});
const token=letter(a.email,'reset'),password=random();
await guest('auth/reset',{...token,password});
await guest('auth/reset',{...token,password},400);
await a.api('auth/login',{login:a.email,password});
await a.api('auth/change',{current:password,password:pass});
for(const {api} of [a,b]){
  await api('auth/delete',{confirmation:'DELETE',password:'incorrect'},400);
  await api('auth/delete',{confirmation:'DELETE',password:pass});
  assert(!(await api('auth/session')).user);
}
await guest(art,undefined,404);
for(let i=0;i<8;i++)await guest('auth/login',{login:b.name,password:random()},i<7?401:429);
console.log('Verified logout, single-use reset, password changes, account deletion and login throttling');
