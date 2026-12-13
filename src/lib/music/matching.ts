import { normalize, type Release, type ReleaseData } from './release.ts';

function sameTitle(a: string, b: string) {
  const key = (s: string) => normalize(s).replaceAll(' ', '') || s.trim().toLowerCase();
  return Boolean(a && b && key(a) === key(b));
}

export function matches(candidate: ReleaseData, records: Release[]) {
  return records.flatMap(record => {
    if (record.deletedAt) return [];
    const edition = Boolean(
      (candidate.releaseId && candidate.releaseId === record.releaseId) ||
      (candidate.discogsId && candidate.discogsId === record.discogsId)
    );
    const group = candidate.groupId && candidate.groupId === record.groupId;
    if (!edition && !group && !(sameTitle(candidate.artist, record.artist)
      && sameTitle(candidate.title, record.title))) return [];
    const different = (['format', 'editionYear', 'releaseId', 'discogsId'] as const)
      .some(key => candidate[key] && record[key] && candidate[key] !== record[key]);
    const reason = edition ? 'Same edition ID' : different ? 'Different edition or format'
      : group ? 'Same release group' : 'Same artist and title';
    return [{ record, reason, score: edition ? 3 : different ? 1 : 2 }];
  }).sort((a, b) => b.score - a.score);
}

export function acquire(wish: Release, input: ReleaseData): Release {
  const result = { ...wish };
  for (const [key, value] of Object.entries(input)) {
    if (!['format','acquired','value','status'].includes(key)) {
      const current = wish[key as keyof Release];
      if (Array.isArray(current) ? current.length : current != null && current !== '') continue;
    }
    if (value !== null && value !== '' && (!Array.isArray(value) || value.length)) {
      Object.assign(result, { [key]: value });
    }
  }
  return { ...result, id: wish.id, status: 'Owned', deletedAt: null };
}
