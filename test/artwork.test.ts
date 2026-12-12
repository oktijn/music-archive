import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { expect, it } from 'vitest';
import { ArtworkStorage, boundedBytes, encode } from '../src/lib/server/artwork/storage.ts';
import { trustedSource } from '../src/lib/server/artwork/fetch.ts';
import { blankRelease } from '../src/lib/music/release.ts';

it('persists validated replacements by ID independently of external enrichment', async () => {
  const root = await mkdtemp(join(tmpdir(), 'archive-cover-'));
  try {
    const storage = new ArtworkStorage(root);
    const row = { ...blankRelease('Owned'), id: '../test', deletedAt: null };
    const image = await sharp({ create: { width: 420, height: 210, channels: 3, background: '#aadbfc' } }).png().toBuffer();
    const before = (await storage.versions([row]))[row.id];
    row.artwork = 'https://example.com/image.jpg';
    expect((await storage.versions([row]))[row.id]).not.toBe(before);
    await storage.upload(row.id, image);
    const local = (await storage.versions([row]))[row.id];
    expect(local).toMatch(/^local-/);
    row.artwork = null;
    expect((await storage.versions([row]))[row.id]).toBe(local);
    const bytes = await new ArtworkStorage(root).read(row.id);
    expect(await sharp(await encode(bytes, 250)).metadata()).toMatchObject({ format: 'webp', width: 250, height: 125 });
    await expect(storage.upload(row.id, Buffer.from('<svg></svg>'))).rejects.toThrow();
    expect(await storage.read(row.id)).toEqual(bytes);
    await storage.upload(row.id, await encode(bytes, 150));
    expect((await storage.versions([row]))[row.id]).not.toBe(local);
  } finally {
    await rm(root, { force: true, recursive: true });
  }
});

it('limits incoming streams and checks provider redirects', async () => {
  await expect(boundedBytes(new Response('1234').body, 3)).rejects.toThrow();
  expect(trustedSource(new URL('https://coverartarchive.org/release/a'))).toBe(true);
  expect(trustedSource(new URL('https://ia801.archive.org/cover'), true)).toBe(true);
  for (const url of ['https://localhost/', 'https://archive.org.example.com/', 'http://archive.org/']) {
    expect(trustedSource(new URL(url), true)).toBe(false);
  }
});
