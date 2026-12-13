import { requireUser } from '#lib/server/access.ts';
import { pool } from '#lib/server/db.ts';
import { listening } from '#lib/server/metadata/statsfm.ts';

export async function GET({request}:{request:Request}) {
  const id=await requireUser(request);
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    const user=(await pool.query('select stats_user from profiles where id=$1',[id])).rows[0]?.stats_user;
    const data=user?await listening(user):null;
    return Response.json(data, { headers });
  } catch {
    return Response.json(null, { status: 503, headers });
  }
}
