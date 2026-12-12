import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { writeAtomic } from './cache.ts';

export async function exclusive<T>(name: string, work: () => Promise<T>, wait = 20_000): Promise<T> {
  const file = '.local/locks/' + name + '.lock';
  await mkdir('.local/locks', { recursive: true });
  const until = Date.now() + wait;
  while (true) {
    try {
      await writeFile(file, String(process.pid), { flag: 'wx' });
      break;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      if (Date.now() >= until) throw new Error('Already running: ' + name);
      await sleep(100);
    }
  }
  try { return await work(); }
  finally { await unlink(file); }
}

// The worker and web process share one provider budget on this host.
export async function reserveSlot(name: string, interval: number, defer = false) {
  const path = '.local/locks/' + name + '.next';
  await exclusive(name, async () => {
    const next = Number(await readFile(path, 'utf8').catch(() => 0)) || 0;
    if (!defer && next > Date.now()) {
      if (next - Date.now() > 3500) throw new Error('Provider cooling down');
      await sleep(next - Date.now());
    }
    await writeAtomic(path, String(Math.max(next, Date.now() + interval)));
  });
}
