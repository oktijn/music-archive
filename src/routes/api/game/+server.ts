import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { readScore } from '#lib/music/game.ts';
import { pool } from '#lib/server/db.ts';
import { requireUser } from '#lib/server/access.ts';

// Personal statistics only. Client games cannot issue rewards.
export const PUT:RequestHandler=async({request})=>{
  const actor=await requireUser(request);
  const value=await request.json().catch(()=>null);
  const score=readScore(JSON.stringify(value));
  if(!score.rounds || score.rounds!==value?.rounds) error(400,'Invalid game result.');
  const {total,streak,best,wins,rounds,attempts}=score;
  await pool.query(`update profiles set score=$2 where id=$1 and (score is null or (score->>'rounds')::bigint<$3)`,
    [actor,{total,streak,best,wins,rounds,attempts},rounds]);
  return new Response(null,{status:204});
};
