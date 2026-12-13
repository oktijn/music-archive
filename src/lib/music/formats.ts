import type { Release } from './release.ts';
import { hashName } from './color.ts';

export type Formats = ReadonlyMap<string, 'CD' | 'Vinyl'>;

export function displayFormat(row: Release, formats: Formats) {
  return row.status === 'Wishlist' ? formats.get(row.id) ?? 'Unknown' : row.format ?? 'Unknown';
}

// Keep the majority of each artist's old per-ID assignments. Ties are free to rebalance.
export function wishlistFormats(records: Release[]): Formats {
  const artists = new Map<string, string[]>();
  for (const row of records) {
    if (row.status !== 'Wishlist' || row.deletedAt) continue;
    const artist = row.artist.normalize('NFKC').toLowerCase().trim().replace(/\s+/g,' ') || row.id;
    const ids = artists.get(artist) ?? [];
    ids.push(row.id);
    artists.set(artist, ids);
  }
  const groups = Array.from(artists, ([artist,ids]) => {
    const votes = ids.reduce((n,id) => n + (hashName(id) % 2 ? 1 : -1), 0);
    return { artist, ids, side:Math.sign(votes), cost:Math.abs(votes) / ids.length };
  });
  const total = groups.reduce((n,g) => n + g.ids.length, 0);
  let balance = groups.reduce((n,g) => n + g.side * g.ids.length, 0);
  groups.sort((a,b) => a.cost - b.cost || b.ids.length - a.ids.length ||
    hashName(a.artist) - hashName(b.artist) || a.artist.localeCompare(b.artist, 'en'));
  const formats = new Map<string,'CD'|'Vinyl'>();
  for (const group of groups) {
    if (!group.side) {
      group.side = -Math.sign(balance) || (hashName(group.artist) % 2 ? 1 : -1);
      balance += group.side * group.ids.length;
    } else if (Math.abs(balance) > total * .12 && group.side === Math.sign(balance)
      && group.ids.length < Math.abs(balance)) {
      // Only move whole groups when it materially improves a skewed split.
      group.side *= -1;
      balance += 2 * group.side * group.ids.length;
    }
    for (const id of group.ids) formats.set(id, group.side === 1 ? 'Vinyl' : 'CD');
  }
  return formats;
}
