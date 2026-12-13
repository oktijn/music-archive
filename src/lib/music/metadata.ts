import type { ReleaseData } from './release.ts';
import type { Tracklist } from './tracks.ts';

export type Album = Pick<ReleaseData, 'artist' | 'title' | 'type' | 'year' | 'genres' | 'artwork'> & {
  groupId: string;
  description: string;
};

export type Edition = Pick<ReleaseData, 'format' | 'editionYear' | 'labels'> & {
  releaseId: string;
  tracks?: number;
  variation?: string;
  front?: boolean;
  description: string;
};

export function variations(editions: Edition[], format: ReleaseData['format']) {
  const seen = new Set<string>();
  const result = [];
  for (const edition of editions) {
    if (format && edition.format !== format) continue;
    const variant = edition.variation?.match(/\b(?:deluxe|expanded|extended|bonus(?: tracks?)?|alternate (?:cover|artwork)|alternative (?:cover|artwork)|anniversary|special edition|mono|stereo|remix(?:ed)?)\b/i)?.[0];
    const label = [variant, edition.tracks ? edition.tracks + ' tracks' : ''].filter(Boolean).join(' · ');
    if (!label || seen.has(label.toLowerCase())) continue;
    seen.add(label.toLowerCase());
    result.push({edition,label,variant});
  }
  return result.length === 1 && !result[0].variant ? [] : result;
}

export interface EditionPage {
  editions: Edition[];
  next: number | null;
}

export interface MetadataProvider {
  search(term: string): Promise<Album[]>;
  editions(groupId: string, offset: number): Promise<EditionPage>;
  identify(records: ReleaseData[]): Promise<(string | null)[]>;
  genres(groupId: string): Promise<string[]>;
  tracks(groupId: string | null, releaseId: string | null): Promise<Tracklist | null>;
}

export function coverUrl(groupId: string) {
  return 'https://coverartarchive.org/release-group/' + groupId + '/front';
}

export function imageUrl(url: string, size: 100 | 250 | 500 | 1200) {
  if (/^https:\/\/[^/]+\.mzstatic\.com\//i.test(url)) {
    return url.replace(/\/(\d+)x(\d+)bb(-\d+)?\.jpg$/, (match, width, height) =>
      Math.max(+width, +height) > size ? `/${size}x${size}bb.jpg` : match);
  }
  if (url.startsWith('https://coverartarchive.org/')) {
    return url.replace(/\/front(?:-\d+)?$/, '/front-' + Math.max(size, 250));
  }
  return url;
}
