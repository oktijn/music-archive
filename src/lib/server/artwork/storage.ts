import { readFile, readdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { digest, writeAtomic } from '../cache.ts';
import type { Release } from '../../music/release.ts';

export const uploadLimit = 12 * 1024 * 1024;
const formats = new Set(['png', 'jpeg', 'webp']);
const pixels = 36_000_000;

export async function encode(input: Uint8Array, size: number) {
  const image = sharp(input, { limitInputPixels: pixels, failOn: 'warning' });
  const info = await image.metadata();
  if (!formats.has(info.format) || (info.pages ?? 1) !== 1 || !info.width || !info.height) {
    throw new Error('Unsupported artwork');
  }
  return image.rotate().resize(size, size, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: size > 500 ? 92 : 84 }).toBuffer();
}

export async function boundedBytes(stream: ReadableStream<Uint8Array> | null, max: number) {
  if (!stream) throw new Error('Missing image');
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  let length = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > max) {
      await reader.cancel();
      throw new Error('Image exceeds limit');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export function imageVersion(row:Release) {
  const identity = [row.artwork, row.releaseId, row.groupId, row.artist, row.title, row.year, row.type];
  return digest(JSON.stringify(identity)).slice(0,24);
}

export class ArtworkStorage {
  private root: string;
  constructor(root: string) { this.root = root; }

  private path(id: string) {
    return join(this.root, digest(id) + '.webp');
  }

  async versions(rows: Release[]) {
    const files = new Set(await readdir(this.root).catch(error => {
      if (error.code === 'ENOENT') return [];
      throw error;
    }));
    const versions: Record<string, string> = Object.create(null);
    await Promise.all(rows.map(async row => {
      if (files.has(digest(row.id) + '.webp')) {
        const file = await stat(this.path(row.id));
        versions[row.id] = 'local-' + file.mtimeMs + '-' + file.size;
      } else {
        versions[row.id] = imageVersion(row);
      }
    }));
    return versions;
  }

  async upload(id: string, input: Uint8Array) {
    if (input.length > uploadLimit) throw new Error('Image exceeds limit');
    const data = await encode(input, 3000);
    await writeAtomic(this.path(id), data);
  }

  async read(id: string) {
    return readFile(this.path(id));
  }
}
