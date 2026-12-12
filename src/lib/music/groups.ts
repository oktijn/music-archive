import type { Release } from './release.ts';

export type Grouping = 'decade' | 'genre' | 'style';
export interface Cluster {
  label: string;
  members: Release[];
}

export function groupArchive(rows: Release[], by: Grouping) {
  const unknown: Release[] = [];
  const buckets = new Map<string, Release[]>();
  for (const row of rows) {
    if (row.deletedAt) continue;
    const label = by === 'decade' ? row.year && Math.floor(row.year / 10) * 10 + 's'
      : by === 'genre' ? row.genres[0] : row.styles[0];
    if (!label) { unknown.push(row); continue; }
    if (!buckets.has(label)) buckets.set(label, []);
    buckets.get(label)!.push(row);
  }
  const groups = [...buckets].map(([label, members]) => ({ label, members }));
  groups.sort((a,b) => b.members.length - a.members.length || a.label.localeCompare(b.label));
  const others = groups.length > 8 ? groups.splice(7).flatMap(g => g.members) : [];
  groups.sort((a,b) => a.label.localeCompare(b.label));
  if (others.length) groups.push({ label: 'Other', members: others });
  return { groups, unknown };
}
