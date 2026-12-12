import { STATSFM_USERNAME } from '$app/env/private';
import { listening } from '#lib/server/metadata/statsfm.ts';

export async function GET() {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    const data = STATSFM_USERNAME ? await listening(STATSFM_USERNAME) : null;
    return Response.json(data, { headers });
  } catch {
    return Response.json(null, { status: 503, headers });
  }
}
