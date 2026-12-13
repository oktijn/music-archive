import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { incomplete } from '../src/lib/music/completion.ts';
import { actionable, classify, commitBatch, delay, plan, recheck } from '../src/lib/server/enrichment/plan.ts';
import { decide } from '../src/lib/server/library.ts';
import { commandSchema } from '../src/lib/server/validation.ts';

const row: Release = { ...blankRelease('Owned'), id: 'one', title: 'Archive', artist: 'Test',
  deletedAt: null, genres: ['Pop','Soul'] };
const patch = { year: 1996, labels: ['Example'], genres: ['Conflicting'] };

it('retains the supplied tag spelling and never invents broader genres', () => {
  expect(classify(['Alternative rock','indie pop'])).toEqual({ genres: [], styles:['Alternative rock','indie pop'] });
});

it('limits manual completion to blank descriptive fields, including records without a known format', () => {
  const command = commandSchema.parse({ action:'complete', original:row, patch:{ labels:['A','B'] } });
  expect(decide([row], command)).toMatchObject({record:{labels:['A','B'],format:null}});
  expect(() => decide([{...row,labels:['Concurrent']}], command)).toThrow();
  expect(() => decide([row], { action:'complete',original:row,patch:{ genres:['Replacement'] } })).toThrow();
  expect(commandSchema.safeParse({...command,patch:{value:40}}).success).toBe(false);
});

it('prioritizes owned copies and protects confirmed and concurrently filled fields', () => {
  const wish: Release = { ...row, status: 'Wishlist', id: 'two' };
  expect(incomplete([wish,row])).toEqual([row,wish]);
  expect(plan(row, patch)).toEqual({ year: 1996, labels: ['Example'] });
  const candidates = [{ original: row, patch }];
  expect(recheck([{ ...row, artist: 'Another' }], candidates)).toEqual([]);
  expect(recheck([wish,{ ...row, labels: ['Mine'] }], candidates)).toMatchObject([
    { record: { id: 'one', year: 1996, genres: row.genres, labels: ['Mine'] } }
  ]);
  expect(delay(3)).toBeGreaterThan(delay(2));
});

it('checks the changed cells after committing and detects failed readback', async () => {
  const batch = [{ original: row, patch }];
  let stored = row;
  await expect(commitBatch({
    change: async decide => { const [op] = decide([row]); if (op.kind === 'replace') stored = op.record; },
    read: async () => [stored]
  }, batch)).resolves.toBe(2);
  await expect(commitBatch({
    change: async decide => { decide([row]); }, read: async () => [row]
  }, batch)).rejects.toThrow('Verification');
});

it('does not spend requests on edition-only gaps without a source or on local covers', () => {
  const item = { ...row, styles:['Rock'], type:'Album' as const, year:2000, groupId:'known' };
  expect(actionable(item,true,false)).toEqual([]);
  expect(actionable({...item,releaseId:'edition'},false,false)).toEqual(['labels','artwork']);
});
