import type { RequestHandler } from './$types';
import { library } from '#lib/server/config.ts';
import { LibraryError } from '#lib/server/library.ts';
import { commandSchema } from '#lib/server/validation.ts';
import { verifyManualTags } from '#lib/server/metadata/vocabulary.ts';
import { artwork } from '#lib/server/artwork/index.ts';

function failure(error: unknown) {
  if (error instanceof LibraryError) {
    return Response.json({ message: error.message, duplicates: error.duplicates }, { status: error.status });
  }
  return Response.json({ message: 'Unexpected archive error. Check server configuration and sheet structure.' }, { status: 500 });
}

export const GET: RequestHandler = async ({ url }) => {
  try {
    const archive = library();
    const records = await archive.list(url.searchParams.has('refresh'));
    const data = { records, versions: await artwork.versions(records), checkedAt: archive.checkedAt };
    return Response.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    return failure(error);
  }
};

export const POST: RequestHandler = async ({ request, url }) => {
  if (request.headers.get('origin') !== url.origin ||
    request.headers.get('content-type')?.split(';')[0] !== 'application/json') {
    return new Response(null, { status: 403 });
  }
  const parsed = commandSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const field = issue.path.at(-1);
    const message = field && field !== 'data' ? `Check ${String(field)}. ${issue.message}` : issue.message;
    return Response.json({ message }, { status: 400 });
  }
  try {
    await verifyManualTags(parsed.data);
    await library().save(parsed.data);
    return new Response(null, { status: 204 });
  } catch (error) {
    return failure(error);
  }
};
