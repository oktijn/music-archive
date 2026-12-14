import { readFile } from 'node:fs/promises';
import { pool } from '../db.ts';
import { imageVersion } from './storage.ts';
import { digest, writeAtomic } from '../cache.ts';
import { coverMatch } from '../metadata/index.ts';
import { coverUrl } from '../../music/metadata.ts';
import type { Release } from '../../music/release.ts';
import { encode } from './storage.ts';
import { download, trustedSource, MissingImage } from './fetch.ts';

export async function versions(owner:string,records:Release[]) {
  const {rows}=await pool.query('select id,cover_version from entries where owner=$1 and id=any($2::text[]) and cover_version is not null',[owner,records.map(r=>r.id)]);
  const local=new Map(rows.map(row=>[row.id,row.cover_version]));
  return Object.fromEntries(records.map(row=>[row.id,local.get(row.id)??imageVersion(row)]));
}

export const artwork={
  async read(id:string,version:string):Promise<Buffer>{
    const row=(await pool.query('select cover from entries where id=$1 and cover_version=$2',[id,version])).rows[0];
    if(!row?.cover) throw Error('Cover changed');
    return row.cover;
  },
  async upload(owner:string,id:string,version:string,input:Buffer){
    const data=await encode(input,3000);
    const next='local-'+crypto.randomUUID();
    const result=await pool.query(`update entries set cover=$1,cover_version=$2 where id=$3 and owner=$4
      and deleted_at is null and cover_version is not distinct from $5`,
      [data,next,id,owner,version.startsWith('local-')?version:null]);
    return result.rowCount?next:null;
  }
};
const misses=new Map<string,number>();
export const missing=(id:string,v:string)=>(misses.get(imageFile(id,v,false))??0)>Date.now();
const outages=new Map<string,number>();
const pending = new Map<string, Promise<Buffer | null>>();

function imageFile(id: string, version: string, large: boolean) {
  return '.cache/images/' + digest([id, version, large].join('/')) + '.webp';
}

async function resolve(row: Release, version: string, large: boolean) {
  const size = large ? 1200 : 250;
  if (!large) {
    const full = await readFile(imageFile(row.id, version, true)).catch(() => null);
    if (full) return encode(full, size);
  }
  const candidates = new Set<string>();
  if (row.artwork && trustedSource(new URL(row.artwork))) candidates.add(row.artwork);
  if (row.releaseId) candidates.add('https://coverartarchive.org/release/' + row.releaseId + '/front');
  let outage=false;
  async function attempt(source: string) {
    try {
      return await encode(await download(source, size), size);
    } catch(error) {
      if(!(error instanceof MissingImage))outage=true;
      return null;
    }
  }
  for (const source of candidates) {
    const result = await attempt(source);
    if (result) return result;
  }
  const group = await coverMatch(row,!candidates.size);
  if(group&&!candidates.has(coverUrl(group))){
    const result=await attempt(coverUrl(group));
    if(result)return result;
  }
  if(outage)throw Error('Temporary artwork failure');
  return null;
}

export async function cover(row: Release, version: string, large: boolean) {
  if(version.startsWith('local-')) return encode(await artwork.read(row.id,version),large?1200:250);
  const file = imageFile(row.id, version, large);
  if((misses.get(file)??0)>Date.now()) return null;
  const hit = await readFile(file).catch(() => null);
  if (hit) return hit;
  if((outages.get(file)??0)>Date.now())throw Error('Retry later');
  const running = pending.get(file);
  if (running) return running;
  const task = resolve(row, version, large).then(async bytes => {
    if (bytes) await writeAtomic(file, bytes).catch(() => {});
    else {
      if(misses.size>=2000) misses.delete(misses.keys().next().value!);
      misses.set(file,Date.now()+15*60_000);
    }
    return bytes;
  }).catch(error=>{
    if(outages.size>=2000)outages.delete(outages.keys().next().value!);
    outages.set(file,Date.now()+60_000);
    throw error;
  }).finally(() => pending.delete(file));
  pending.set(file, task);
  return task;
}
