import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export function digest(value: string) {
  return createHash('sha256').update(value).digest('hex');
}

export async function writeAtomic(file: string, value: Uint8Array | string) {
  await mkdir(dirname(file), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  await writeFile(temp, value);
  await rename(temp, file);
}

export async function cachedJson<T>(file: string, get: () => Promise<T>): Promise<T> {
  try {
    const saved = JSON.parse(await readFile(file, 'utf8'));
    if (saved.until > Date.now() && 'value' in saved) return saved.value;
  } catch {
    // Rebuild missing or corrupt cache entries.
  }
  const value = await get();
  const until = Date.now() + (value ? 30 : 1) * 86_400_000;
  await writeAtomic(file, JSON.stringify({ value, until })).catch(() => {});
  return value;
}
