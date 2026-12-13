import { expect, it } from 'vitest';
import { parseAlbums, parseEditions } from '../src/lib/server/metadata/musicbrainz.ts';
import { imageUrl } from '../src/lib/music/metadata.ts';

const id = '810272e0-aef1-3d85-b2d3-e512e87fc38c';

it('keeps credited artists, missing years and secondary release types', () => {
  const [album] = parseAlbums({ 'release-groups': [{
    id, title: 'Title', 'primary-type': 'Album', 'secondary-types': ['Live'],
    'artist-credit': [{ name: 'A', joinphrase: ' & ' }, { name: 'B' }]
  }] });
  expect(album).toMatchObject({ artist: 'A & B', year: null, type: 'Live', groupId: id });
});

it('skips digital-only editions and keeps unknown physical formats unassigned', () => {
  const page = parseEditions({ 'release-count': 10, releases: [
    { id, media: [{ format: 'Digital Media' }] },
    { id, date: '1997-09', title:'Title (Deluxe Edition)', media: [{ format: '12" Vinyl' }] },
    { id, media: [{ format: null }] }
  ] }, 2);
  expect(page.next).toBe(5);
  expect(page.editions.map(e => e.format)).toEqual(['Vinyl', null]);
  expect(page.editions[0].variation).toBe('Deluxe Edition');
  expect(page.editions[0].editionYear).toBe(1997);
  expect(() => parseAlbums({})).toThrow();
});

it('requests appropriate thumbnail resolutions without increasing smaller source dimensions', () => {
  const small = 'https://is1-ssl.mzstatic.com/image/thumb/100x100bb.jpg';
  expect(imageUrl(small, 500)).toBe(small);
  expect(imageUrl(small.replace('100x100', '3000x3000'), 250)).toContain('250x250');
  expect(imageUrl('https://coverartarchive.org/release-group/' + id + '/front', 100)).toMatch(/front-250$/);
});
