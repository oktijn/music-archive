import type { RequestHandler } from './$types';
import { library } from '#lib/server/config.ts';
import { tracklist } from '#lib/server/metadata/index.ts';

export const GET: RequestHandler = async ({ url }) => {
  try {
    const release = (await library().list()).find(row => row.id === url.searchParams.get('id'));
    if (!release) return new Response(null, { status: 404 });
    return Response.json(await tracklist(release), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ message: 'Tracklist temporarily unavailable.' }, { status: 503 });
  }
};
