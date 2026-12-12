import { fields, missing, type Proposal } from '../../music/completion.ts';
import { normalize, type Release } from '../../music/release.ts';
import type { Album } from '../../music/metadata.ts';
import { equal, type Change, type MusicRepository } from '../library.ts';
import { recordSchema } from '../validation.ts';

export interface Candidate { original: Release; patch: Proposal }

export function matchesGroup(row: Release, group: Album) {
  return Boolean(normalize(row.artist) && normalize(row.title) &&
    normalize(row.artist) === normalize(group.artist) && normalize(row.title) === normalize(group.title) &&
    (!row.year || !group.year || row.year === group.year) && (!row.type || !group.type || row.type === group.type));
}

export function plan(row: Release, proposed: Proposal) {
  const patch: Proposal = {};
  for (const key of fields) {
    const value = proposed[key];
    if (!missing(row, key) || value == null || (Array.isArray(value) && !value.length)) continue;
    const valid = recordSchema.shape[key].safeParse(value);
    if (valid.success) Object.assign(patch, { [key]: valid.data });
  }
  return patch;
}

export function recheck(current: Release[], candidates: Candidate[]): Change[] {
  const rows = new Map(current.map(r => [r.id, r]));
  return candidates.flatMap(({ original, patch }): Change[] => {
    const before = rows.get(original.id);
    if (!before || before.deletedAt) return [];
    for (const key of ['artist','title','year','type','releaseId','discogsId','groupId','format','editionYear'] as const) {
      if (original[key] !== before[key]) return [];
    }
    const safe = plan(before, plan(original, patch));
    return Object.keys(safe).length ? [{ kind: 'replace', before, record: { ...before, ...safe } }] : [];
  });
}

export async function commitBatch(repository: MusicRepository, candidates: Candidate[]) {
  let changes: Change[] = [];
  await repository.change(current => changes = recheck(current, candidates));
  if (!changes.length) return 0;
  const after = new Map((await repository.read()).map(r => [r.id, r]));
  let verified = 0;
  for (const change of changes) {
    if (change.kind !== 'replace') continue;
    for (const key of fields) {
      if (equal(change.before[key], change.record[key])) continue;
      if (!equal(after.get(change.record.id)?.[key], change.record[key])) throw new Error('Verification failed');
      verified++;
    }
  }
  return verified;
}

export const delay = (attempt: number) => Math.min(24 * 30, 2 ** Math.min(attempt, 10)) * 3600000;
