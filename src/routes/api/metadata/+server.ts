import type { RequestHandler } from './$types';
import { z } from 'zod';
import { requireUser } from '#lib/server/access.ts';
import { provider } from '#lib/server/metadata/index.ts';

const querySchema = z.union([
  z.strictObject({ term: z.string().trim().min(1).max(150) }),
  z.strictObject({ genres: z.uuid() }),
  z.strictObject({ group: z.uuid(), offset: z.coerce.number().int().min(0).max(10000).default(0) })
]);

export const GET: RequestHandler = async ({url,request})=>{
  await requireUser(request);
  const query = querySchema.safeParse(Object.fromEntries(url.searchParams));
  if (!query.success) return Response.json({ message: 'Invalid metadata query.' }, { status: 400 });
  try {
    const parameters = query.data;
    const results = 'term' in parameters ? await provider.search(parameters.term)
      : 'genres' in parameters ? await provider.genres(parameters.genres)
        : await provider.editions(parameters.group, parameters.offset);
    return Response.json(results);
  } catch {
    return Response.json({ message: 'MusicBrainz is unavailable. Try again or enter the details manually.' }, { status: 503 });
  }
};
