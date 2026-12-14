import { readFile } from 'node:fs/promises';
import { getMigrations } from 'better-auth/db/migration';
import { auth } from '../src/lib/server/auth.ts';
import { pool, transaction } from '../src/lib/server/db.ts';

try {
  const migrations=await getMigrations(auth().options);
  await migrations.runMigrations();
  await transaction(async db=>{
    await db.query('create table if not exists schema_version(version integer primary key, installed timestamptz default now())');
    await db.query('lock schema_version in exclusive mode');
    if(!(await db.query('select 1 from schema_version where version=7')).rowCount) {
      await db.query(await readFile('scripts/007.sql','utf8'));
      await db.query('insert into schema_version values(7)');
    }
    if(!(await db.query('select 1 from schema_version where version=71')).rowCount){
      await db.query(await readFile('scripts/071.sql','utf8'));
      await db.query('insert into schema_version values(71)');
    }
    await db.query('create unique index if not exists auth_subject on account("providerId","accountId")');
    await db.query('create unique index if not exists auth_method on account("userId","providerId")');
  });
  console.log('Database schema v0.7.1 ready');
} catch(error) {
  console.error('Schema setup failed', (error as {code?:string}).code||'Check local database configuration');
  process.exitCode=1;
} finally {await pool.end()}
