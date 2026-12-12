import type { Release } from './release.ts';

export const manualFields = ['year','type','genres','styles','labels'] as const;
export const fields = [...manualFields,'groupId','artwork'] as const;
export type Field = typeof fields[number];
export type Proposal = Partial<Pick<Release, Field>>;

export function missing(row: Release, key: Field) {
  const value = row[key];
  return value == null || (Array.isArray(value) && !value.length);
}

export function incomplete(records: Release[], manual = false) {
  return records.filter(row => !row.deletedAt && (manual ? manualFields : fields)
    .some(field => missing(row, field))).sort((a,b) => Number(a.status === 'Wishlist') - Number(b.status === 'Wishlist'));
}
