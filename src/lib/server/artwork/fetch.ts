import { imageUrl } from '../../music/metadata.ts';
import { boundedBytes } from './storage.ts';

export class MissingImage extends Error {}

export function trustedSource(url: URL, redirect = false) {
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return url.hostname === 'coverartarchive.org' || url.hostname.endsWith('.mzstatic.com')
    || (redirect && (url.hostname === 'archive.org' || url.hostname.endsWith('.archive.org')));
}

// Only fetch provider-owned hosts. Recheck every redirect before following it.
export async function download(source: string, size: 250 | 500 | 1200): Promise<Buffer> {
  let url = new URL(imageUrl(source, size));
  const signal = AbortSignal.timeout(12_000);
  for (let hop = 0; hop < 6; hop++) {
    if (!trustedSource(url, hop > 0)) throw new Error('Unsupported image host');
    const response = await fetch(url, { signal, redirect: 'manual' });
    const location = response.headers.get('location');
    if (location && response.status >= 300 && response.status < 400) {
      await response.body?.cancel();
      url = new URL(location, url);
      continue;
    }
    if (!response.ok) {
      await response.body?.cancel();
      if (response.status === 404 && size !== 500 && source.startsWith('https://coverartarchive.org/')) {
        return download(source, 500);
      }
      if(response.status===404||response.status===410)throw new MissingImage();
      throw new Error('Artwork provider unavailable');
    }
    return boundedBytes(response.body, 16 * 1024 * 1024);
  }
  throw new Error('Too many redirects');
}
