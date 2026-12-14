import type { RequestHandler } from './$types';
import { roomAccess,requireUser } from '#lib/server/access.ts';
import { readEntries } from '#lib/server/postgres.ts';
import { pool } from '#lib/server/db.ts';
import { artworkHint } from '#lib/server/artwork/hint.ts';
import { artwork, cover, versions } from '#lib/server/artwork/index.ts';
import { boundedBytes, uploadLimit } from '#lib/server/artwork/storage.ts';

export const GET: RequestHandler = async ({ url,request }) => {
  const {row:profile}=await roomAccess(request,url,url.searchParams.get('id')??'');
  try {
    const row = (await readEntries(pool,profile.id,url.searchParams.get('id')??'')).find(row => row.id === url.searchParams.get('id'));
    if (!row) return new Response(null, { status: 404 });
    const version = (await versions(profile.id,[row]))[row.id];
    const hint = url.searchParams.get('hint');
    if (hint !== null && hint !== 'color' && hint !== 'blur') return new Response(null,{status:400});
    const source = !hint && url.searchParams.has('original') && version.startsWith('local-')
      ? await artwork.read(row.id,version) : await cover(row, version, !hint && url.searchParams.has('large'));
    const bytes = source && hint ? await artworkHint(source,hint) : source;
    if (!bytes) return new Response(null,{status:204,headers:{'Cache-Control':'private, max-age=300'}});
    return new Response(new Uint8Array(bytes), { headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': url.searchParams.get('v') === version ? 'private, no-cache' : 'no-store',
      'X-Content-Type-Options': 'nosniff'
    } });
  } catch {
    return new Response(null,{status:503,headers:{'Retry-After':'60'}});
  }
};

export const POST: RequestHandler = async ({ request, url }) => {
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  if (!['image/jpeg','image/webp','image/png'].includes(request.headers.get('content-type') ?? '') ||
      Number(request.headers.get('content-length')) > uploadLimit) {
    return Response.json({ message: 'Choose a JPEG, PNG or WebP up to 12 MB.' }, { status: 400 });
  }
  const actor=await requireUser(request);
  try {
    const row = (await readEntries(pool,actor,url.searchParams.get('id')??'')).find(r => !r.deletedAt && r.id === url.searchParams.get('id'));
    if (!row || (await versions(actor,[row]))[row.id] !== url.searchParams.get('v')) {
      return Response.json({ message: 'The release changed. Refresh the database before replacing its cover.' }, { status: 409 });
    }
    const version=await artwork.upload(actor,row.id,url.searchParams.get('v')!,await boundedBytes(request.body,uploadLimit));
    if(!version) return new Response(null,{status:409});
    return Response.json({version});
  } catch {
    return Response.json({ message: 'Cover could not be saved. Check the image, database and artwork directory.' }, { status: 422 });
  }
};
