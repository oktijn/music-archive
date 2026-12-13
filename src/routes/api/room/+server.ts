import type { RequestHandler } from './$types';
import { RoomStore, preferencesSchema, type PreferencesRepository } from '#lib/server/room.ts';
import { library } from '#lib/server/config.ts';
import { ownedArtwork } from '#lib/room/configuration.ts';

const store:PreferencesRepository = new RoomStore();
const headers = { 'Cache-Control':'private, no-store' };
const failure = (status:number, message:string) => Response.json({message}, {headers,status});

export const GET: RequestHandler = async () => {
  try { return Response.json(await store.read(), {headers}); }
  catch { return failure(503,'Cannot read the saved room. Check the local room file.'); }
};

export const PUT: RequestHandler = async ({request,url}) => {
  if (request.headers.get('origin') !== url.origin || request.headers.get('content-type') !== 'application/json')
    return failure(403,'Local requests only.');
  if (Number(request.headers.get('content-length')) > 3*1024*1024) return failure(413,'Settings too large.');
  const result = preferencesSchema.safeParse(await request.json().catch(() => null));
  if (!result.success) return failure(400,'Check the room decorations and window placement.');
  try {
    const mounts = result.data.config.positions.filter(p => p.upper?.id === 'album');
    if (mounts.length) {
      const current = await library().list(true);
      if (mounts.some(p => !ownedArtwork(current,p.upper?.releaseId)))
        return failure(409,'One of the mounted albums is no longer owned. Refresh the archive.');
    }
    const next = await store.save(result.data.config, request.headers.get('if-match') ?? '',result.data.profile);
    if (!next) return failure(409,'The room changed elsewhere. Reload before saving again.');
    return Response.json(next,{headers});
  } catch (error) {
    if (error instanceof RangeError) return failure(400,'Choose a still JPEG, PNG or WebP under 2 MiB.');
    return failure(503,'Could not save your room. Check local storage and archive access.');
  }
};
