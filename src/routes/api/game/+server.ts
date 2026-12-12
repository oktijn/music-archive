import type { RequestHandler } from './$types';
import { PREVIEW_DIR } from '$app/env/private';
import { z } from 'zod';
import { library } from '#lib/server/config.ts';
import { begin, audio, submit } from '#lib/server/game/rounds.ts';
import { folderProvider } from '#lib/server/game/previews.ts';

const provider = folderProvider(PREVIEW_DIR || '.local/previews');
const command = z.union([
  z.strictObject({ owned:z.boolean(), wishlist:z.boolean(), failed:z.uuid().optional() })
    .refine(v => v.owned || v.wishlist),
  z.strictObject({ token:z.uuid(), guesses:z.array(z.string().max(250)).length(3) })
]);
const headers = { 'Cache-Control':'private, no-store' };

export const POST: RequestHandler = async ({ url, request }) => {
  if (request.headers.get('origin') !== url.origin) return new Response(null,{status:403});
  const body = command.safeParse(await request.json().catch(() => null));
  if (!body.success) return new Response(null,{status:400});
  const data = body.data;
  try {
    if ('guesses' in data) return Response.json(submit(data.token,data.guesses),{headers});
    const rows = (await library().list()).filter(row => !row.deletedAt && row.artist && row.title &&
      (row.status === 'Owned' ? data.owned : data.wishlist));
    return Response.json(await begin(provider,rows,data.failed),{headers});
  } catch {
    return new Response(null,{status:503});
  }
};

export const GET: RequestHandler = async ({ url }) => {
  try {
    const bytes = await audio(provider,url.searchParams.get('token') || '');
    return new Response(new Uint8Array(bytes),{headers:{...headers,'Content-Type':'application/octet-stream',
      'X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}});
  } catch { return new Response(null,{status:404}); }
};
