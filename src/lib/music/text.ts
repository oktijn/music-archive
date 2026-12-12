import { normalize } from './release.ts';

// Bounded edit distance with adjacent transpositions.
export function similar(a: string, b: string, limit: number) {
  if (a === b) return true;
  if (!limit || Math.abs(a.length - b.length) > limit || a.length > 128) return false;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  let twoBack = previous;
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(row[j-1]+1, previous[j]+1, previous[j-1]+Number(a[i-1] !== b[j-1]));
      if (i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) {
        row[j] = Math.min(row[j], twoBack[j-2] + 1);
      }
    }
    twoBack = previous;
    previous = row;
  }
  return previous[b.length] <= limit;
}

export function searchFor(query: string) {
  const terms = normalize(query).split(' ').filter(Boolean);
  return (record: { artist: string; title: string }) => {
    const title = record.artist + ' ' + record.title;
    if (!terms.length) return title.includes(query.trim());
    const full = normalize(title);
    return terms.every(t => full.includes(t) || (t.length >= 4 &&
      full.split(' ').some(word => similar(word, t, t.length >= 9 ? 2 : 1))));
  };
}
