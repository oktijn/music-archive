export const formats = ['CD', 'Vinyl', 'Cassette', 'Other'] as const;
export const releaseTypes = ['Album', 'EP', 'Single', 'Compilation', 'Live', 'Soundtrack', 'Other'] as const;
export const statuses = ['Owned', 'Wishlist'] as const;

export interface ReleaseData {
  artist: string;
  title: string;
  type: typeof releaseTypes[number] | null;
  format: typeof formats[number] | null;
  year: number | null;
  editionYear: number | null;
  labels: string[];
  genres: string[];
  styles: string[];
  status: typeof statuses[number];
  priority: number | null;
  rating: number | null;
  acquired: string | null;
  value: number | null;
  groupId: string | null;
  releaseId: string | null;
  discogsId: string | null;
  artwork: string | null;
}

export interface Release extends ReleaseData {
  id: string;
  deletedAt: string | null;
}

export function blankRelease(status: ReleaseData['status']): ReleaseData {
  return {
    artist: '', title: '', type: null, format: null, year: null, editionYear: null,
    labels: [], genres: [], styles: [], status, priority: null, rating: null,
    acquired: null, value: null, groupId: null, releaseId: null, discogsId: null, artwork: null
  };
}

export function tags(input: string): string[] {
  return [...new Set(input.split(';').map(value => value.trim()).filter(Boolean))];
}

export function normalize(text: string): string {
  return text.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

export const euro = new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' });

export function displayDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
  });
}

export function summary(records: Release[]) {
  const active = records.filter(r => !r.deletedAt);
  const owned = active.filter(r => r.status === 'Owned');
  const wishlist = active.filter(r => r.status === 'Wishlist');
  const valued = owned.filter(r => r.value !== null);
  const artists = new Set(owned.map(r => r.artist.trim().toLowerCase()).filter(Boolean));
  return {
    active, owned, wishlist, artists: artists.size, valued: valued.length,
    total: valued.length ? valued.reduce((cents, r) => cents + Math.round(r.value! * 100), 0) / 100 : null
  };
}

const day = 86_400_000;
export const retentionDays = 30;

export function daysLeft(deletedAt: string, now = Date.now()) {
  return Math.max(0, Math.ceil((Date.parse(deletedAt) + retentionDays * day - now) / day));
}
