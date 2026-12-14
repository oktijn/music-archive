import { setTimeout as sleep } from 'node:timers/promises';
import { reserveSlot } from '../coordination.ts';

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
    await reserveSlot('musicbrainz', 1100);
    next = Date.now() + 1100;
  } finally {
    if (!background) interactive--;
  }
}

async function request(url: string, contact: string, background: boolean, retries = 2): Promise<unknown> {
  await reserve(background);
  const response = await fetch(url, {
    headers: { 'User-Agent': `MusicArchive/0.7.1 (${contact})`, Accept: url.endsWith('fmt=txt') ? 'text/plain' : 'application/json' },
    signal: AbortSignal.timeout(12_000)
  });
  if (response.ok) return url.endsWith('fmt=txt') ? response.text() : response.json();
  if ([429, 503].includes(response.status)) {
    const header = response.headers.get('Retry-After') || '';
    const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now() || 10_000;
    await reserveSlot('musicbrainz', Math.max(delay, 1800), true);
    if (retries && delay <= 2000) return request(url, contact, background, retries - 1);
  }
  throw new Error('MusicBrainz HTTP ' + response.status);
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
