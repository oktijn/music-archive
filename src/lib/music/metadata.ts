import type { ReleaseData } from './release.ts';
import type { Tracklist } from './tracks.ts';

export type Album = Pick<ReleaseData, 'artist' | 'title' | 'type' | 'year' | 'genres' | 'artwork'> & {
  groupId: string;
  description: string;
};

export type Edition = Pick<ReleaseData, 'format' | 'editionYear' | 'labels'> & {
  releaseId: string;
  description: string;
};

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
