import type { RequestHandler } from './$types';
import { roomAccess } from '#lib/server/access.ts';
import { readEntries } from '#lib/server/postgres.ts';
import { pool } from '#lib/server/db.ts';
import { tracklist } from '#lib/server/metadata/index.ts';

export const GET: RequestHandler = async ({url,request})=>{
  const {row}=await roomAccess(request,url,url.searchParams.get('id')??'');
  try {
    const release = (await readEntries(pool,row.id,url.searchParams.get('id')??'')).find(row => row.id === url.searchParams.get('id'));
    if (!release) return new Response(null, { status: 404 });
    return Response.json(await tracklist(release), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ message: 'Tracklist temporarily unavailable.' }, { status: 503 });
  }
};
