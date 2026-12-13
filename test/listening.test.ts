import { expect, it } from 'vitest';
import { weeks } from '../src/lib/music/listening.ts';
import { activity, failure, daily, ranked, recent } from '../src/lib/server/metadata/statsfm.ts';

it('uses Amsterdam Monday boundaries even across both daylight saving changes', () => {
  for (const [iso, hours] of [['2026-03-29T22:15Z',167], ['2026-10-25T23:15Z',169]] as const) {
    const now = Date.parse(iso);
    const { dates, today, start } = weeks(now);
    expect(today).toBe(0);
    expect((start - dates[0]) / 3600000).toBe(hours);
    const days = Object.fromEntries(dates.slice(0,8).map(ms => [new Date(ms).toISOString(), { durationMs: 120 }]));
    expect(daily({ items: { days } }, now)).toEqual(Array(8).fill(120));
    expect(() => daily({ items: { days } }, now + 86400000)).toThrow();
  }
});

it('keeps only explicit genre classifications and strips preview links from listening history', () => {
  expect(ranked({ items: [{ genre: { tag: 'soul' }, playedMs: 300 }] })).toEqual([{ tag:'soul', ms:300 }]);
  const plays = recent({ items: [{ endTime: '2026-05-01T10:00:00Z', track: {
    id: 8, name: 'Track', artists: [{name:'Artist'}], albums: [], spotifyPreview: 'unused'
  } }] });
  expect(plays[0]).toMatchObject({ title: 'Track', cover: null, trackId: 8 });
  expect(plays[0]).not.toHaveProperty('spotifyPreview');
});

it('confirms an omitted current day independently and rejects shifted windows', async () => {
  const now = Date.parse('2026-12-13T10:00Z');
  const { dates } = weeks(now);
  const days = Object.fromEntries(dates.slice(0,-1).map(d => [new Date(d).toISOString(), { durationMs: 99 }]));
  const load = async () => ({ items: { durationMs: 12345 } });
  expect((await activity({items:{days}}, now, load)).at(-1)).toBe(12345);
  delete days[new Date(dates[1]).toISOString()];
  await expect(activity({items:{days}}, now, load)).rejects.toThrow();
  const totals = async (after: number) => {
    expect(after).toEqual(dates[0]);
    return { items: { durationMs: 99 * 12 } };
  };
  const full = await activity({items:{days}}, now, totals);
  expect(full[1]).toBe(0);
  expect(full.at(-1)).toBe(0);
  days['2001-01-01T00:00:00Z'] = {durationMs:0};
  await expect(activity({items:{days}}, now, totals)).rejects.toThrow();
  expect(failure(new Error('Provider cooling down'))).toBe('rate');
  expect(failure(new SyntaxError())).toBe('invalid');
});
