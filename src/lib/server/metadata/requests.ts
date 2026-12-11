import { setTimeout as sleep } from 'node:timers/promises';

// One shared clock across interactive search, edition browsing and background cover requests.
let next = 0;
const pending = new Map<string, Promise<unknown>>();
const cache = new Map<string, { expires: number; value: unknown }>();
let interactive = 0;

async function reserve(background: boolean) {
  if (!background) interactive++;
  try {
    while (Date.now() < next || (background && interactive > 0)) {
      await sleep(Math.max(100, next - Date.now()));
    }
    next = Date.now() + 1100;
  } finally {
    if (!background) interactive--;
  }
}

async function request(url: string, contact: string, background: boolean, retry = true): Promise<unknown> {
  await reserve(background);
  const response = await fetch(url, {
    headers: { 'User-Agent': `MusicArchive/0.1 (${contact})`, Accept: 'application/json' },
    signal: AbortSignal.timeout(12_000)
  });
  if (response.ok) return response.json();
  if ([429, 503].includes(response.status)) {
    const seconds = Number(response.headers.get('Retry-After')) || 10;
    next = Math.max(next, Date.now() + seconds * 1000);
    if (background && retry && seconds <= 15) return request(url, contact, background, false);
  }
  throw new Error('MusicBrainz unavailable');
}

export function musicBrainzRequest(url: string, contact: string, background: boolean) {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return Promise.resolve(hit.value);
  const existing = pending.get(url);
  if (existing) return existing;
  if (pending.size >= 60) throw new Error('Queue full');

  const result = request(url, contact, background).then(value => {
    if (cache.size >= 100) cache.delete(cache.keys().next().value!);
    cache.set(url, { expires: Date.now() + 900_000, value });
    return value;
  }).finally(() => pending.delete(url));
  pending.set(url, result);
  return result;
}
