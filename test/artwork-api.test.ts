import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it, vi } from 'vitest';
import { blankRelease } from '../src/lib/music/release.ts';

const row = { ...blankRelease('Owned'), id: 'synthetic', deletedAt: null };
vi.mock('../src/lib/server/access.ts',()=>({roomAccess:async()=>({row:{id:'owner'}}),requireUser:async()=>'owner'}));
vi.mock('../src/lib/server/postgres.ts',()=>({readEntries:async()=>[row]}));
const state=vi.hoisted(()=>({cover_version:null as string|null,cover:null as Buffer|null}));
vi.mock('../src/lib/server/db.ts',()=>({pool:{query:async(sql:string,args:unknown[])=>{
  if(sql.startsWith('update')) {state.cover=args[0] as Buffer;state.cover_version=args[1] as string;}
  return {rows:state.cover_version?[{id:'synthetic',...state}]:[],rowCount:1};
}}}));

it('checks upload origin and revision and serves the replacement at both sizes', async () => {
  const root = await mkdtemp(join(tmpdir(), 'archive-api-'));
  vi.doMock('$app/env/private', () => ({ ARTWORK_DIR: root, MUSICBRAINZ_CONTACT: '' }));
  try {
    const { POST, GET } = await import('../src/routes/api/artwork/+server.ts');
    const { versions } = await import('../src/lib/server/artwork/index.ts');
    const initial = (await versions('owner',[row]))[row.id];
    const url = new URL('http://localhost/api/artwork?id=synthetic&v=' + initial);
    const image = await sharp({ create: { width: 580, height: 290, channels: 3, background: '#2a2a3b' } })
      .png().toBuffer();
    const upload = (origin: string, bytes: Buffer) => {
      const request = new Request(url, {
        method: 'POST', headers: { origin, 'content-type': 'image/png' }, body: new Uint8Array(bytes)
      });
      return POST({ request, url } as Parameters<typeof POST>[0]);
    };

    expect((await upload('https://example.org', image)).status).toBe(403);
    expect((await upload(url.origin, Buffer.from('invalid'))).status).toBe(422);
    const saved = await upload(url.origin, image);
    expect(saved.status).toBe(200);
    expect((await upload(url.origin, image)).status).toBe(409);
    url.searchParams.set('v', (await saved.json()).version);
    for (const width of [250, 580]) {
      if (width > 250) url.searchParams.set('large', '');
      const result = await GET({ url } as Parameters<typeof GET>[0]);
      expect(result.headers.get('Cache-Control')).toContain('no-cache');
      expect(await sharp(await result.arrayBuffer()).metadata()).toMatchObject({ format: 'webp', width });
    }
    url.searchParams.set('original','');
    for (const [hint,width] of [['color',1],['blur',7]] as const) {
      url.searchParams.set('hint',hint);
      const response = await GET({ url } as Parameters<typeof GET>[0]);
      expect(await sharp(await response.arrayBuffer()).metadata()).toMatchObject({width,height:width});
    }
    url.searchParams.set('hint','unknown');
    expect((await GET({ url } as Parameters<typeof GET>[0])).status).toBe(400);
  } finally {
    vi.doUnmock('$app/env/private');
    await rm(root, { recursive: true, force: true });
  }
});
