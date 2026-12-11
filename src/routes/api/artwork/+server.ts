import type { RequestHandler } from './$types';
import { library } from '#lib/server/config.ts';
import { coverMatch } from '#lib/server/metadata/index.ts';
import { coverUrl, imageUrl } from '#lib/music/metadata.ts';

export const GET: RequestHandler = async ({ url }) => {
  try {
    const id = url.searchParams.get('id');
    const record = (await library().list()).find(row => row.id === id);
    if (!record) return new Response(null, { status: 404 });
    const group = await coverMatch(record);
    if (!group) return new Response(null, { status: 404, headers: { 'Cache-Control': 'private, max-age=3600' } });
    const size = Number(url.searchParams.get('size'));
    return new Response(null, { status: 302, headers: {
      Location: imageUrl(coverUrl(group), size === 1200 ? 1200 : size === 500 ? 500 : 250),
      'Cache-Control': 'private, max-age=86400'
    } });
  } catch {
    return new Response(null, { status: 503 });
  }
};
