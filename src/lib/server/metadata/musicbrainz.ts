import { z } from 'zod';
import { normalize, releaseTypes, type ReleaseData } from '../../music/release.ts';
import { coverUrl, type Album, type Edition, type MetadataProvider } from '../../music/metadata.ts';
import { musicBrainzRequest } from './requests.ts';
import { parseTracks, standardEdition } from './tracks.ts';

const groups = z.object({
  'release-groups': z.array(z.object({
    id: z.uuid(), title: z.string(), disambiguation: z.string().optional(),
    'primary-type': z.string().nullish(), 'secondary-types': z.array(z.string()).optional(),
    'first-release-date': z.string().optional(),
    'artist-credit': z.array(z.object({ name: z.string(), joinphrase: z.string().optional() })),
    genres: z.array(z.object({ name: z.string(), count: z.number().optional() })).optional()
  }))
});

const releases = z.object({
  'release-count': z.int(),
  releases: z.array(z.object({
    id: z.uuid(), title:z.string().optional(), country: z.string().nullish(), date: z.string().nullish(),
    disambiguation: z.string().optional(), packaging: z.string().nullish(),
    'cover-art-archive': z.object({front:z.boolean()}).optional(),
    media: z.array(z.object({ format: z.string().nullish(), 'track-count': z.int().nonnegative().optional() })).optional(),
    'label-info': z.array(z.object({
      label: z.object({ name: z.string() }).nullish(), 'catalog-number': z.string().nullish()
    })).optional()
  }))
});

function year(date?: string | null) {
  return date && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : null;
}

function quote(term: string) {
  return '"' + term.replace(/["\\]/g, ' ') + '"';
}

export function parseAlbums(raw: unknown): Album[] {
  return groups.parse(raw)['release-groups'].map(item => {
    const types = [...(item['secondary-types'] ?? []), item['primary-type']];
    const type = types.find(t => releaseTypes.some(option => option === t));
    return {
      groupId: item.id, title: item.title, artwork: coverUrl(item.id),
      artist: item['artist-credit'].map(a => a.name + (a.joinphrase ?? '')).join(''),
      year: year(item['first-release-date']), type: releaseTypes.find(t => t === type) ?? null,
      description: item.disambiguation ?? '', genres: item.genres?.filter(g => (g.count ?? 1) > 0)
        .sort((a,b) => (b.count ?? 0) - (a.count ?? 0)).map(g => g.name) ?? []
    };
  });
}

function physicalFormat(media: string): Edition['format'] {
  if (/vinyl/i.test(media)) return 'Vinyl';
  if (/cassette/i.test(media)) return 'Cassette';
  if (/\b(cd|hdcd|sacd)\b/i.test(media)) return 'CD';
  return null;
}

export function parseEditions(raw: unknown, offset: number) {
  const page = releases.parse(raw);
  const editions: Edition[] = [];
  for (const item of page.releases) {
    const media = item.media?.map(m => m.format).filter(Boolean).join(' + ') || '';
    if (media && media.split(' + ').every(m => m === 'Digital Media')) continue;
    const info = item['label-info'] ?? [];
    const labels = [...new Set(info.flatMap(l => l.label ? [l.label.name] : []))];
    editions.push({
      variation:[item.disambiguation,item.title?.match(/[(\[]([^\])]+)[\])]\s*$/)?.[1]].filter(Boolean).join(' '),
      front:item['cover-art-archive']?.front,
      tracks:item.media?.every(m=>m['track-count'] != null) ? item.media.reduce((n,m)=>n+(m['track-count'] ?? 0),0) : undefined,
      releaseId: item.id, editionYear: year(item.date), labels, format: physicalFormat(media),
      description: [item.date, item.country, media, ...labels, info[0]?.['catalog-number'],
        item.disambiguation, item.packaging].filter(Boolean).join(' · ') || item.id
    });
  }
  const end = offset + page.releases.length;
  return { editions, next: end > offset && end < page['release-count'] ? end : null };
}

export class MusicBrainz implements MetadataProvider {
  private contact: string;

  constructor(contact: string) {
    this.contact = contact;
  }

  private get(path: string, params: Record<string, string>, background = false) {
    const query = new URLSearchParams({ ...params, fmt: 'json' });
    return musicBrainzRequest('https://musicbrainz.org/ws/2/' + path + '?' + query, this.contact, background);
  }

  async search(term: string) {
    const words = normalize(term).split(' ').filter(Boolean).map(quote);
    const any = words.map(word => `(artist:${word} OR releasegroup:${word})`).join(' AND ');
    const exact = `artist:${quote(term)}^3 OR releasegroup:${quote(term)}^4`;
    const query = any ? `${exact} OR (${any})` : exact;
    return parseAlbums(await this.get('release-group/', { query, limit: '25' }));
  }

  async editions(groupId: string, offset: number) {
    const raw = await this.get('release/', {
      'release-group': groupId, inc: 'labels+media', status:'official', limit: '100', offset: String(offset)
    });
    return parseEditions(raw, offset);
  }

  async group(id: string) {
    const raw = await this.get('release-group/' + id, { inc: 'artists+genres' }, true);
    return parseAlbums({ 'release-groups': [raw] })[0];
  }

  async labels(id: string, group: string) {
    const raw = await this.get('release/' + id, { inc: 'labels+release-groups' }, true);
    const entry = z.object({ id: z.uuid(), 'release-group': z.object({ id: z.uuid() }) }).parse(raw);
    if (entry.id !== id || entry['release-group'].id !== group) return [];
    return parseEditions({ 'release-count': 1, releases: [raw] }, 0).editions[0]?.labels ?? [];
  }

  async genres(groupId: string) {
    const raw = await this.get('release-group/' + groupId, { inc: 'genres' });
    const { genres } = z.object({
      genres: z.array(z.object({ name: z.string(), count: z.number() }))
    }).parse(raw);
    return genres.filter(g => g.count > 0).sort((a,b) => b.count - a.count)
      .slice(0, 6).map(g => g.name);
  }

  async tracks(groupId: string | null, releaseId: string | null) {
    let id = releaseId;
    if (!id && groupId) {
      id = standardEdition(await this.get('release/', {
        'release-group': groupId, inc: 'media', status: 'official', limit: '100'
      }));
    }
    if (!id) return null;
    return parseTracks(await this.get('release/' + id, { inc: 'recordings' }), Boolean(releaseId));
  }

  async identify(records: ReleaseData[]) {
    const query = records.map(r => `(artist:${quote(r.artist)} AND releasegroup:${quote(r.title)})`).join(' OR ');
    const candidates = parseAlbums(await this.get('release-group/', { query, limit: '50' }, true));
    return records.map(data => {
      const exact = candidates.filter(album =>
        normalize(album.artist) === normalize(data.artist) && normalize(album.title) === normalize(data.title)
        && (!data.year || !album.year || data.year === album.year)
        && (!data.type || !album.type || data.type === album.type)
      );
      return exact.length === 1 ? exact[0].groupId : null;
    });
  }
}
