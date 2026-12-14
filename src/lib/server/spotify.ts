import {getOAuthState} from 'better-auth/api';
import {z} from 'zod';
import {pool,type Db} from './db.ts';

// Spotify Personal returns an immutable account_id, without an email claim.
// Only the local, verified account may supply the email required by Better Auth.
const profile=z.object({account_id:z.string().min(1).max(256)});

export async function resolveSpotify(db:Db,data:unknown,link?:{userId:string;email:string}){
  const parsed=profile.safeParse(data);
  if(!parsed.success)return null;
  const id=parsed.data.account_id;
  const result=link
    ?await db.query('select email from "user" where id=$1 and email=$2 and "emailVerified"',[link.userId,link.email])
    :await db.query(`select u.email from "user" u join account a on a."userId"=u.id
      where a."providerId"='spotify' and a."accountId"=$1 and u."emailVerified"`,[id]);
  const email:string|undefined=result.rows[0]?.email;
  if(!email)return null;
  return {user:{email,emailVerified:true},data:{id,email,images:[],display_name:''}};
}

export async function spotifyIdentity({accessToken}:{accessToken?:string}){
  if(!accessToken)return null;
  const result=await fetch('https://api.spotify.com/v1/me',{headers:{authorization:'Bearer '+accessToken},
    redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!result.ok)return null;
  return resolveSpotify(pool,await result.json(),(await getOAuthState())?.link);
}
