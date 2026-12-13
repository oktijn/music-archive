import type { RequestHandler } from './$types';
import { library } from '#lib/server/config.ts';
import { artworkHint } from '#lib/server/artwork/hint.ts';
import { artwork, cover } from '#lib/server/artwork/index.ts';
import { boundedBytes, uploadLimit } from '#lib/server/artwork/storage.ts';

export const GET: RequestHandler = async ({ url }) => {
  try {
    const row = (await library().list()).find(row => row.id === url.searchParams.get('id'));
    if (!row) return new Response(null, { status: 404 });
    const version = (await artwork.versions([row]))[row.id];
    const hint = url.searchParams.get('hint');
    if (hint !== null && hint !== 'color' && hint !== 'blur') return new Response(null,{status:400});
    const source = !hint && url.searchParams.has('original') && version.startsWith('local-')
      ? await artwork.read(row.id) : await cover(row, version, !hint && url.searchParams.has('large'));
    const bytes = source && hint ? await artworkHint(source,hint) : source;
    if (!bytes) return new Response(null, { status: 404 });
    return new Response(new Uint8Array(bytes), { headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': url.searchParams.get('v') === version ? 'private, max-age=604800, immutable' : 'no-store',
      'X-Content-Type-Options': 'nosniff'
    } });
  } catch {
    return new Response(null, { status: 503 });
  }
};

export const POST: RequestHandler = async ({ request, url }) => {
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  if (!['image/jpeg','image/webp','image/png'].includes(request.headers.get('content-type') ?? '') ||
      Number(request.headers.get('content-length')) > uploadLimit) {
    return Response.json({ message: 'Choose a JPEG, PNG or WebP up to 12 MB.' }, { status: 400 });
  }
  try {
    const row = (await library().list(true)).find(r => !r.deletedAt && r.id === url.searchParams.get('id'));
    if (!row || (await artwork.versions([row]))[row.id] !== url.searchParams.get('v')) {
      return Response.json({ message: 'The release changed. Refresh the database before replacing its cover.' }, { status: 409 });
    }
    await artwork.upload(row.id, await boundedBytes(request.body, uploadLimit));
    return Response.json({ version: (await artwork.versions([row]))[row.id] });
  } catch {
    return Response.json({ message: 'Cover could not be saved. Check the image, database and artwork directory.' }, { status: 422 });
  }
};
