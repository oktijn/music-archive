import { imageUrl } from '../../music/metadata.ts';
import { boundedBytes } from './storage.ts';

export function trustedSource(url: URL, redirect = false) {
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return false;
  return url.hostname === 'coverartarchive.org' || url.hostname.endsWith('.mzstatic.com')
    || (redirect && (url.hostname === 'archive.org' || url.hostname.endsWith('.archive.org')));
}

// Only fetch provider-owned hosts. Recheck every redirect before following it.
export async function download(source: string, large: boolean) {
  let url = new URL(imageUrl(source, large ? 1200 : 250));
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
    if (!response.ok) throw new Error('Missing artwork');
    return boundedBytes(response.body, 16 * 1024 * 1024);
  }
  throw new Error('Too many redirects');
}
