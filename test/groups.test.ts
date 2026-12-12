import { expect, it } from 'vitest';
import { blankRelease, type Release } from '../src/lib/music/release.ts';
import { groupArchive } from '../src/lib/music/groups.ts';
import { layout } from '../src/lib/components/display/orbits.ts';

const owned: Release = {
  ...blankRelease('Owned'), id: 'a', deletedAt: null, genres: ['Pop','Electronic'], year: 1998
};
const wish: Release = { ...owned, id: 'b', status: 'Wishlist', genres: [], year: 1999 };

it('places each active release once and leaves unknown metadata unassigned', () => {
  const rows = [owned, wish, { ...owned, id: 'c', deletedAt: '2026-01-02T00:00:00Z' }];
  expect(groupArchive(rows, 'decade').groups).toEqual([{ label: '1990s', members: [owned, wish] }]);
  expect(groupArchive(rows, 'genre')).toEqual({
    groups: [{ label: 'Pop', members: [owned] }], unknown: [wish]
  });
  expect(groupArchive(rows, 'style')).toEqual({ groups: [], unknown: [owned, wish] });
});

it('bounds the number of orbits without dropping releases on wide or narrow screens', () => {
  const rows = Array.from({ length: 3000 }, (_, i) => ({
    ...owned, id: String(i), genres: ['Genre ' + i % 31]
  }));
  const { groups } = groupArchive(rows, 'genre');
  expect(groups).toHaveLength(8);
  expect(groups.at(-1)?.label).toBe('Other');
  expect(new Set(groups.flatMap(g => g.members))).toEqual(new Set(rows));
  for (const [width, height] of [[250,440], [900,360]]) {
    for (const orbit of layout(groups, width, height)) {
      expect(orbit.radius).toBeGreaterThan(0);
      expect(orbit.x).toBeGreaterThan(0);
      expect(orbit.x).toBeLessThan(width);
      expect(orbit.y).toBeGreaterThan(0);
      expect(orbit.y).toBeLessThan(height);
    }
  }
});
