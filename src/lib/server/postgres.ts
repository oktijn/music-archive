import { digest } from './cache.ts';
import { pool,transaction,type Db } from './db.ts';
import { recordSchema } from './validation.ts';
import type { Release } from '../music/release.ts';
import type { Change,MusicRepository } from './library.ts';

export async function readEntries(db:Db,owner:string,id?:string) {
  const result=await db.query(`select e.id,e.status,e.format,to_char(e.acquired,'YYYY-MM-DD') acquired,
    e.euros::float8 value,e.deleted_at "deletedAt",d.labels,d.edition_year "editionYear",d.artwork,
    d.discogs_id "discogsId",d.release_id "releaseId",a.artist,a.title,a.kind type,
    a.release_year "year",a.genres,a.styles,a.group_id "groupId"
    from entries e join editions d on e.edition=d.id join albums a on a.id=d.album_id
    where e.owner=$1 and ($2::text is null or e.id=$2) order by e.position`,[owner,id??null]);
  return result.rows.map(row=>recordSchema.parse({...row,deletedAt:row.deletedAt?.toISOString()??null}));
}

async function metadata(db:Db,r:Release) {
  const album=[r.artist,r.title,r.type,r.year,r.groupId,r.genres,r.styles];
  const id=digest(JSON.stringify(album));
  await db.query('insert into albums values($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing',[id,...album]);
  const edition=[id,r.releaseId,r.discogsId,r.editionYear,r.labels,r.artwork];
  const key=digest(JSON.stringify(edition));
  await db.query('insert into editions values($1,$2,$3,$4,$5,$6,$7) on conflict do nothing',[key,...edition]);
  return key;
}

export async function writeEntry(db:Db,owner:string,change:Change) {
  if(change.kind==='remove') {
    await db.query('delete from entries where id=$1 and owner=$2',[change.before.id,owner]);
    return;
  }
  const r=change.record;
  const args=[r.id,owner,await metadata(db,r),r.status,r.format,r.acquired,r.value,r.deletedAt];
  if(change.kind==='add') {
    await db.query('insert into entries(id,owner,edition,status,format,acquired,euros,deleted_at) values($1,$2,$3,$4,$5,$6,$7,$8)',args);
  } else {
    await db.query(`update entries set edition=$3,status=$4,format=$5,acquired=$6,euros=$7,deleted_at=$8
      where id=$1 and owner=$2`,args);
  }
}

export class PostgresRepository implements MusicRepository {
  owner:string;
  constructor(owner:string) { this.owner=owner; }
  read(){return readEntries(pool,this.owner)}
  async change(decide:(rows:Release[])=>Change[]) {
    await transaction(async db=>{
      await db.query('select id from profiles where id=$1 for update',[this.owner]);
      const changes=decide(await readEntries(db,this.owner));
      for(const change of changes) await writeEntry(db,this.owner,change);
      if(changes.some(c=>c.kind!=='add')) await db.query('select discard_unused_metadata()');
    });
  }
}
