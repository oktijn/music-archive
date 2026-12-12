import { readFile, lstat } from 'node:fs/promises';
import { join } from 'node:path';
import { z } from 'zod';

const names = z.array(z.string().trim().min(1)).max(30).default([]);
const clip = z.object({
  releaseId:z.string().min(1), title:z.string().trim().min(1), artist:z.string().optional(),
  file:z.string().regex(/^[^/\\:]+\.(wav|mp3|m4a|ogg|flac)$/i),
  titles:names, artists:names, albums:names
});
export type Clip = z.infer<typeof clip>;
export interface PreviewProvider {
  clips(): Promise<Clip[]>;
  audio(clip: Clip): Promise<Uint8Array>;
}

export function folderProvider(root: string): PreviewProvider {
  return {
    async clips() {
      const file = await readFile(join(root,'manifest.json'),'utf8').catch(error => {
        if (error.code === 'ENOENT') return '[]';
        throw error;
      });
      return z.array(clip).parse(JSON.parse(file.replace(/^\uFEFF/,'')));
    },
    async audio(entry) {
      const file = join(root,entry.file);
      const info = await lstat(file);
      if (!info.isFile() || info.size > 12*1024*1024) throw new Error('Invalid clip');
      return new Uint8Array(await readFile(file));
    }
  };
}
