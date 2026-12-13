import type { RequestHandler } from './$types';
import { library } from '#lib/server/config.ts';
import { LibraryError } from '#lib/server/library.ts';
import { commandSchema } from '#lib/server/validation.ts';
import { verifyManualTags } from '#lib/server/metadata/vocabulary.ts';
import { versions,missing } from '#lib/server/artwork/index.ts';
import { trustedSource } from '#lib/server/artwork/fetch.ts';
import { requireUser,roomAccess } from '#lib/server/access.ts';
import { readEntries } from '#lib/server/postgres.ts';
import { pool } from '#lib/server/db.ts';

function failure(error: unknown) {
  if (error instanceof LibraryError) {
    return Response.json({ message: error.message, duplicates: error.duplicates }, { status: error.status });
  }
  return Response.json({ message: 'Unexpected archive error. Check server configuration and database connectivity.' }, { status: 500 });
}

export const GET: RequestHandler = async ({ url,request }) => {
  const {row,self}=await roomAccess(request,url);
  try {
    const records=self ? await library(row.id).list() : (await readEntries(pool,row.id)).filter(r=>!r.deletedAt);
    const keys=await versions(row.id,records);
    const unavailable=records.filter(r=>missing(r.id,keys[r.id])).map(r=>r.id);
    const visible=self?records:records.map(r=>({...r,acquired:null,value:null,
      format:r.status==='Wishlist'?null:r.format,
      artwork:r.artwork && trustedSource(new URL(r.artwork))?r.artwork:null}));
    return Response.json({records:visible,versions:keys,unavailable,checkedAt:Date.now()},
      {headers:{'Cache-Control':'private, no-store'}});
  } catch (error) {return failure(error)}
};

export const POST: RequestHandler = async ({ request, url }) => {
  if (request.headers.get('origin') !== url.origin ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return new Response(null, { status: 403 });
  }
  const actor=await requireUser(request);
  const parsed = commandSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.at(-1);
    const message = field && field !== 'data' ? `Check ${String(field)}. ${issue.message}` : issue.message;
    return Response.json({ message }, { status: 400 });
  }
  try {
    await verifyManualTags(parsed.data);
    await library(actor).save(parsed.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
};
