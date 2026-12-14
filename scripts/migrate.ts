import {normalizeName,usernamePattern} from '../src/lib/room/credentials.ts';
import { JWT } from 'google-auth-library';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { randomBytes,randomUUID } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { auth } from '../src/lib/server/auth.ts';
import { pool,transaction } from '../src/lib/server/db.ts';
import { readEntries,writeEntry } from '../src/lib/server/postgres.ts';
import { digest } from '../src/lib/server/cache.ts';
import { parseTabs } from '../src/lib/server/sheets/mapping.ts';
import { RoomStore } from '../src/lib/server/room.ts';
import { ArtworkStorage,encode } from '../src/lib/server/artwork/storage.ts';

const apply=process.argv.includes('--apply') && !process.argv.includes('--dry-run');
const env=process.env;
const name=normalizeName(env.IMPORT_USERNAME||'');
const email=env.IMPORT_EMAIL?.trim().toLowerCase()||name+'@archive.test';
async function migrate(){
  if(!env.GOOGLE_SHEETS_ID || !env.GOOGLE_APPLICATION_CREDENTIALS || !usernamePattern.test(name))
    throw Error('Configuration');
  const client=new JWT({keyFile:env.GOOGLE_APPLICATION_CREDENTIALS,scopes:['https://www.googleapis.com/auth/spreadsheets.readonly']});
  const base='https://sheets.googleapis.com/v4/spreadsheets/'+encodeURIComponent(env.GOOGLE_SHEETS_ID);
  const tabs=['Library','Trash','Configuration','Statistics'];
  async function snapshot(){
    const ranges=tabs.map(t=>'ranges='+t).join('&');
    const read=async(render:string)=>(await client.request<{valueRanges:{values?:(string|number|boolean)[][]}[]}>({
      url:base+'/values:batchGet?'+ranges+'&valueRenderOption='+render
    })).data.valueRanges.map(x=>x.values??[]);
    const formulas=await read('FORMULA');
    const values=await read('UNFORMATTED_VALUE');
    return {tabs,formulas,values};
  }
  const source=await snapshot();
  const preferences=await new RoomStore().read();
  const history=JSON.parse(await readFile('.local/enrichment.json','utf8').catch(error=>{
    if(error.code==='ENOENT') return '{}';throw error;
  }));
  const backup=JSON.stringify({source,preferences,history});
  const path='backups/sheets-'+digest(backup).slice(0,20)+'.json';
  await mkdir('backups',{recursive:true});
  await writeFile(path,backup,{flag:'wx',mode:0o600}).catch(error=>{if(error.code!=='EEXIST') throw error});
  if(backup!==await readFile(path,'utf8')) throw Error('Backup mismatch');
  const {records}=parseTabs(source.values[0],source.values[1]);
  const store=new ArtworkStorage(env.ARTWORK_DIR||'.local/artwork');
  const versions=await store.versions(records);
  const hash=digest(JSON.stringify([source.formulas.slice(0,2),records,preferences,versions]));
  console.log('Verified private snapshot',path,'records',records.length,'trash',records.filter(r=>r.deletedAt).length,
    'uploads',Object.values(versions).filter(s=>s.startsWith('local-')).length);
  const password=await (await auth().$context).password.hash(randomBytes(32).toString('hex'));
  await transaction(async db=>{
    await db.query('lock imports in exclusive mode');
    const existing=(await db.query('select owner,hash from imports')).rows[0];
    if(existing && (existing.hash!==hash || !existing.owner)) throw Error('Import changed');
    const owner=existing?.owner||randomUUID();
    if(!existing){
      await db.query('insert into "user"(id,name,email,"emailVerified","createdAt","updatedAt") values($1,$2,$3,false,now(),now())',[owner,name,email]);
      await db.query(`insert into account(id,"accountId","providerId","userId",password,"createdAt","updatedAt")
        values($1,$2,'credential',$2,$3,now(),now())`,[randomUUID(),owner,password]);
      await db.query(`update profiles set room=$2,picture=$3,display_name=$4,private=true,stats_user=$5,imported=true where id=$1`,
        [owner,preferences.config,preferences.profile.picture,preferences.profile.displayName,env.STATSFM_USERNAME||null]);
      for(const record of records) {
        await writeEntry(db,owner,{kind:'add',record});
        const local=versions[record.id].startsWith('local-');
        const cover=local?await store.read(record.id):null;
        if(cover) await encode(cover,320);
        await db.query('update entries set enrichment=$2,cover=$3,cover_version=$4 where id=$1',
          [record.id,history[digest(record.id)]||null,cover,local?versions[record.id]:null]);
      }
      await db.query('insert into imports(hash,owner) values($1,$2)',[hash,owner]);
    }
    const imported=await readEntries(db,owner);
    const profile=(await db.query('select * from profiles where id=$1',[owner])).rows[0];
    const state=(await db.query('select id,enrichment,cover_version,cover from entries where owner=$1 order by position',[owner])).rows;
    const differences=records.filter((r,i)=>!isDeepStrictEqual(imported[i],r) ||
      !isDeepStrictEqual(state[i]?.enrichment,history[digest(r.id)]??null));
    for(const entry of state) if(entry.cover_version && !entry.cover.equals(await store.read(entry.id))) throw Error('Artwork mismatch');
    if(differences.length || records.length!==imported.length || !isDeepStrictEqual(profile.room,preferences.config) ||
      profile.display_name!==preferences.profile.displayName || profile.picture!==preferences.profile.picture ||
      profile.username!==name || profile.stats_user!==(env.STATSFM_USERNAME||null)) throw Error('Comparison failed');
    const final=await snapshot();
    if(!isDeepStrictEqual(final.formulas.slice(0,2),source.formulas.slice(0,2)) ||
      !isDeepStrictEqual(final.values.slice(0,2),source.values.slice(0,2))) throw Error('Source changed');
    console.log(existing?'Already imported':'Import verified','differences',differences.length);
  },!apply);
  console.log(apply?'Committed. Use Sign in → Forgot password with the import email to start verification and password setup.':'Dry run rolled back.');
}
try {await migrate()} catch(e) {
  const message=(e as Error).message;
  console.error('Import stopped. No source writes.', ['Import changed','Comparison failed','Source changed','Backup mismatch','Artwork mismatch'].includes(message)?message:(e as {code?:number}).code||'Check source, schema and private configuration');
  process.exitCode=1;
} finally {await pool.end()}
