// Portable Windows development instance. Production and Compose use their own PostgreSQL.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import pg from 'pg';

const dir=resolve('.local/pgdata');
const adminFile='.local/cluster-password';
const port=55437;
const random=()=>randomBytes(32).toString('hex');
const bin=(name:string,...args:string[])=>execFileSync(resolve('.local/pgsql/bin/'+name+'.exe'),args,{stdio:'inherit'});
if (process.argv[2]==='stop') {
  bin('pg_ctl','-D',dir,'stop','-m','fast');
  process.exit();
}
if (!existsSync(dir)) {
  writeFileSync(adminFile,random(),{flag:'wx',mode:0o600});
  bin('initdb','-D',dir,'-U','postgres','-A','scram-sha-256','-E','UTF8','--locale=C','--pwfile='+resolve(adminFile));
}
if (!existsSync(dir+'/postmaster.pid')) {
  bin('pg_ctl','-D',dir,'-l',resolve('.local/postgres.log'),'-o','-h 127.0.0.1 -p '+port,'start','-w');
}
const env=existsSync('.env') ? readFileSync('.env','utf8') : '';
if (!/^DATABASE_URL=.+/m.test(env)) {
  const client=new pg.Client({host:'127.0.0.1',port,user:'postgres',database:'postgres',password:readFileSync(adminFile,'utf8').trim()});
  await client.connect();
  const pass=random();
  try {
    await client.query("create role archive login password '"+pass+"'");
    await client.query('create database archive owner archive');
    await client.query('create database archive_test owner archive');
    appendFileSync('.env','\nDATABASE_URL=postgresql://archive:'+pass+'@127.0.0.1:'+port+'/archive\n');
  } finally {await client.end()}
}
if (!/^BETTER_AUTH_SECRET=.+/m.test(env)) appendFileSync('.env','BETTER_AUTH_SECRET='+random()+'\n');
if (!/^BETTER_AUTH_URL=.+/m.test(env)) appendFileSync('.env','BETTER_AUTH_URL=http://127.0.0.1:5173\n');
console.log('Loopback PostgreSQL ready.');
