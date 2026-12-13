import type { RequestHandler } from './$types';
import { z } from 'zod';
import { requireUser } from '#lib/server/access.ts';
import { vocabulary } from '#lib/server/metadata/vocabulary.ts';

export const GET:RequestHandler = async ({url,request})=>{
  await requireUser(request);
  const group = z.uuid().nullable().safeParse(url.searchParams.get('group'));
  if (!group.success) return new Response(null,{status:400});
  try {
    return Response.json(await vocabulary(group.data), {headers:{'Cache-Control':'private, max-age=900'}});
  } catch { return new Response(null,{status:503}); }
};
