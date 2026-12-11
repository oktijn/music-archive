import { describe, expect, it } from 'vitest';
import { blankRelease, daysLeft, summary, type Release } from '../src/lib/music/release.ts';
import { matches } from '../src/lib/music/matching.ts';
import { decide, expired, Library } from '../src/lib/server/library.ts';
import { commandSchema } from '../src/lib/server/validation.ts';

const record: Release = {
  ...blankRelease('Wishlist'), id: 'A', deletedAt: null, artist: 'Björk', title: 'Post',
  format: 'CD', priority: 2, labels: ['One Little Indian']
};
const owned = { ...blankRelease('Owned'), artist: 'Bjork', title: 'POST!', format: 'CD' as const };

describe('release identity', () => {
  it('recognises spelling variants, editions and releases with a common identifier', () => {
    expect(matches(owned, [record])).toHaveLength(1);
    expect(matches({ ...owned, format: 'Vinyl' }, [record])[0].reason).toMatch(/Different/);
    expect(matches({ ...owned, artist: 'Other', discogsId: '4' }, [{ ...record, discogsId: '4' }])[0].score).toBe(3);
    expect(matches(owned, [{ ...record, deletedAt: '2026-01-01' }])).toEqual([]);
  });

  it('confirms intentional duplicates and detects a new match after confirmation', () => {
    const command = { action: 'add' as const, data: owned, confirmed: ['A'] };
    expect(decide([record], command).kind).toBe('add');
    expect(() => decide([record, { ...record, id: 'B' }], command)).toThrow(/duplicates/);
  });

  it('converts only the selected wish and retains metadata', () => {
    const result = decide([record], { action: 'add', data: owned, convert: record });
    expect(result).toMatchObject({ kind: 'replace', record: {
      id: record.id, status: 'Owned', labels: record.labels, priority: null
    } });
    expect(() => decide([{ ...record, priority: 1 }], { action: 'add', data: owned, convert: record })).toThrow();
  });

  it('merges independent edits and rejects competing changes', () => {
    const { id, deletedAt, ...data } = record;
    const cmd = { action: 'edit' as const, original: record, data: { ...data, priority: 1 } };
    expect(decide([{ ...record, year: 1995 }], cmd)).toMatchObject({ record: { priority: 1, year: 1995 } });
    expect(() => decide([{ ...record, priority: 3 }], cmd)).toThrow(/changed/);
  });
});

describe('retention and totals', () => {
  const now = new Date('2026-01-01T12:00:00Z');
  const trashed = { ...record, deletedAt: now.toISOString() };
  it('restores until exactly 30 days after deletion', () => {
    expect(decide([record], { action: 'trash', original: record }, now)).toMatchObject({ record: trashed });
    const restore = { action: 'restore' as const, original: trashed };
    expect(decide([trashed], restore, now)).toMatchObject({ record });
    const end = new Date('2026-01-31T12:00:00Z');
    expect(daysLeft(trashed.deletedAt, +end - 1)).toBe(1);
    expect(() => decide([trashed], restore, end)).toThrow();
    expect(expired([record, trashed], +end)).toEqual([{ kind: 'remove', before: trashed }]);
  });

  it('purges expired records against a fresh snapshot on first read', async () => {
    let rows = [trashed];
    const library = new Library({
      read: async () => rows,
      change: async choose => {
        expect(choose(rows)).toEqual([{ kind: 'remove', before: trashed }]);
        rows = [];
      }
    });
    expect(await library.list()).toEqual([]);
  });

  it('counts explicit zero and excludes trash', () => {
    const album = { ...record, status: 'Owned' as const };
    expect(summary([album]).total).toBeNull();
    expect(summary([album, { ...album, value: 0 }, trashed])).toMatchObject({ total: 0, valued: 1, artists: 1, wishlist: [] });
  });

  it('enforces half stars, real dates, safe URLs and confirmation on permanent deletion', () => {
    for (const invalid of [{ rating: 1.1 }, { acquired: '2026-02-29' }, { artwork: 'javascript:1' }, { value: -1 }]) {
      expect(commandSchema.safeParse({ action: 'add', data: { ...owned, ...invalid } }).success).toBe(false);
    }
    expect(commandSchema.safeParse({ action: 'delete', original: trashed }).success).toBe(false);
  });
});
