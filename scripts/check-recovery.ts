import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
import {letter,visitor,random} from './check-client.ts';
import {pool} from '../src/lib/server/db.ts';

// Exercise the imported-owner path on a disposable account without editing auth state.
const api=visitor(),name='A-b_'+random().slice(0,20),email=name.toLowerCase()+'@archive.test';
const password='A'+random(),short='A'+random().slice(0,3);
const login=(login:string,password:string,status=200)=>api('auth/login',{login,password},status);
const guest=visitor();
const address='?room='+name.toLowerCase();
try{
  assert.equal((await pool.query('select current_database() db')).rows[0].db,'archive_test');
  for(const name of ['xx','a'.repeat(25),'invalid/path'])await api('auth/available',{name},400);
  assert.equal(typeof (await api('auth/available',{name:'z-0'})).available,'boolean');
  assert((await api('auth/available',{name})).available);
  await api('auth/register',{name,email,password:'abcd'},400);
  await api('auth/register',{name:'z/',email,password},400);
  await api('auth/register',{name,email,password});
  assert(!(await api('auth/available',{name:name.toLowerCase()})).available);
  await api('auth/register',{name:name.toLowerCase(),email,password},409);
  const owner=(await pool.query(`update profiles p set imported=true,private=true from "user" u
    where p.username=$1 and u.email=$2 and p.id=u.id and not u."emailVerified" returning p.id`,[name.toLowerCase(),email])).rows[0].id;
  const copies=await pool.query(`insert into entries(id,owner,edition,status,format,acquired,euros)
    select 'MA-'||gen_random_uuid()::text,$1,edition,status,format,acquired,euros from entries
    where owner=(select owner from imports limit 1) and deleted_at is null`,[owner]);
  const expire=async(kind:string)=>{
    const update=await pool.query("update auth_links set expires_at=now()-interval '2 minutes' where subject=$1 and kind=$2 and used_at is null",[owner,kind]);
    assert(update.rowCount);
  };
  await guest('room'+address,undefined,404);
  await login(name,random(),401);
  await login(name,password,403);
  await api('auth/verify',{token:random()},400);
  const old=letter(email,'verify');
  await expire('verify');
  await api('auth/verify',old,410);
  await wait(1050); // Verification JWTs have one-second precision.
  await api('auth/resend',{login:name});
  const proof=letter(email,'verify');
  assert(proof.token!==old.token);
  await expire('verify');
  await wait(1050);
  await api('auth/forgot',{email});
  const fresh=letter(email,'verify');
  assert.equal((await api('auth/verify',fresh)).setup,'sent');
  await api('auth/verify',fresh,409);
  assert(!(await api('auth/session')).user);
  const first=letter(email,'reset');
  await expire('reset');
  await api('auth/reset',{...first,password:short},410);
  await api('auth/forgot',{email});
  const setup=letter(email,'reset');
  await api('auth/reset',{...setup,password:'abcd'},400);
  await api('auth/reset',{...setup,password:short});
  await api('auth/reset',{...setup,password:short},409);
  await login(email,password,401);
  await login(name,short);
  for(let i=0;i<2;i++)assert((await api('auth/session')).user.id===owner);
  const room=await api('room'+address);
  assert(room.self&&room.profile.private&&room.profile.username===name.toLowerCase());
  const library=await api('library');
  assert.equal(library.records.length,copies.rowCount);
  console.log('Private test owner accessed',copies.rowCount,'copied releases after recovery.');
  await api('auth/change',{current:short,password:'abc'},400);
  const long='B'+random().repeat(5);
  await api('auth/change',{current:short,password:long});
  await api('auth/logout',{});
  assert(!(await api('auth/session')).user);
  await login(email,long);
  await api('auth/forgot',{email});
  const final='!'+random().slice(0,3);
  await guest('auth/reset',{...letter(email,'reset'),password:final});
  assert(!(await api('auth/session')).user);
  await login(email,final);
  await api('auth/delete',{confirmation:'DELETE',password:final});
  console.log('Verified recovery, expiry, replay, login methods, password policy, changes and session revocation.');
}finally{await pool.end()}
