import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';
import type { Release } from '../music/release.ts';
import { prominent } from '../music/color.ts';
import { imageUrl } from '../music/metadata.ts';

export const [getArtwork, setArtwork] = createContext<ArtworkCache>();

function decode(url: string) {
  const image = new Image();
  image.decoding = 'async';
  image.referrerPolicy = 'no-referrer';
  image.src = url;
  return image.decode().then(() => image);
}

function sample(image: HTMLImageElement) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 36;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(image, 0, 0, 36, 36);
    return prominent(ctx.getImageData(0, 0, 36, 36).data);
  } catch {
    return null;
  }
}

export class ArtworkCache {
  versions = $state.raw<Record<string, string>>({});
  unavailable = $state.raw<string[]>([]);
  colors = new SvelteMap<string, number[]>();
  images = new SvelteMap<string, HTMLImageElement>();
  private pending = new Map<string, Promise<void>>();
  private failed = new Map<string, number>();
  private background = new Map<string, Release>();
  private sampling = 0;

  url(id: string) {
    return '/api/artwork?' + new URLSearchParams({ id, v: this.versions[id] ?? '' });
  }

  palette(row: Release) {
    const key = this.url(row.id);
    if (this.images.has(key)) return;
    try {
      const color = localStorage.getItem('spine:' + key);
      if (color && /^\d{1,3},\d{1,3},\d{1,3}$/.test(color)) {
        this.colors.set(key, color.split(',').map(Number));
      }
    } catch { /* Storage may be disabled. */ }
    this.background.set(key, row);
    this.nextPalette();
  }

  // Leave browser connections free for details and database operations.
  private nextPalette() {
    if (this.sampling >= 4) return;
    for (const [key, row] of this.background) {
      this.background.delete(key);
      if (key !== this.url(row.id)) continue;
      const task = this.load(row);
      if (!task) continue;
      this.sampling++;
      task.finally(() => {
        this.sampling--;
        this.nextPalette();
      });
      return;
    }
  }

  load(row: Pick<Release, 'id' | 'artwork'>, large = false) {
    if(this.unavailable.includes(row.id) && !this.versions[row.id]?.startsWith('local-')) return;
    const base = this.url(row.id);
    const key = large ? base + '&large' : base;
    if (this.images.has(key) || (this.failed.get(key) ?? 0) > Date.now()) return;
    if (this.pending.has(key)) return this.pending.get(key);
    const custom = row.artwork && !this.versions[row.id]?.startsWith('local-') &&
      !/^https:\/\/(?:coverartarchive\.org|[\w-]+\.mzstatic\.com)\//i.test(row.artwork);
    // Custom external hosts stay in the browser, outside the server's download allowlist.
    const src = custom ? imageUrl(row.artwork!, large ? 1200 : 250) : key;
    const task = decode(src).catch(() => custom ? decode(key) : null).then(image => {
      if (!image) throw new Error('Unavailable');
      if (large) {
        const details = [...this.images.keys()].filter(k => k.endsWith('&large'));
        if (details.length >= 10) this.images.delete(details[0]);
      }
      if (this.images.size >= 160) this.images.delete(this.images.keys().next().value!);
      this.images.set(key, image);
      if (!large && !this.colors.has(base)) {
        const color = sample(image);
        if (!color) return;
        this.colors.set(base, color);
        try { localStorage.setItem('spine:' + base, color.join(',')); } catch { /* Memory still works. */ }
      }
    }).catch(() => this.failed.set(key, Date.now() + 60_000))
      .finally(() => this.pending.delete(key));
    this.pending.set(key, task.then(() => {}));
    return this.pending.get(key);
  }
}
