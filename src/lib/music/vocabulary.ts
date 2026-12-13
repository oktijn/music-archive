export function tagKey(value:string) {
  return value.trim().normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s_\p{Pd}]+/gu,' ');
}

export function dictionary(names:string[]) {
  const result = new Map<string,string>();
  for (const name of names) {
    const key = tagKey(name);
    if (key && !result.has(key)) result.set(key,name);
  }
  return result;
}

export function canonicalTags(values:string[], existing:string[], vocabulary:string[]) {
  const known = dictionary(vocabulary);
  const added = new Set<string>();
  const result:string[] = [];
  for (const value of values) {
    const key = tagKey(value);
    if (existing.includes(value)) {
      result.push(value);
      continue;
    }
    const canonical = known.get(key);
    if (!canonical || added.has(key) || values.some(v => existing.includes(v) && tagKey(v) === key)) return null;
    added.add(key);
    result.push(canonical);
  }
  return result;
}
