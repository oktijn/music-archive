import { z } from 'zod';
import { MUSICBRAINZ_CONTACT } from '$app/env/private';
import { cachedJson } from '../cache.ts';
import { musicBrainzRequest } from './requests.ts';
import { canonicalTags, dictionary } from '../../music/vocabulary.ts';
import type { Command } from '../validation.ts';
import { LibraryError } from '../library.ts';

const valid = z.string().trim().min(1).max(300).regex(/^[^;\p{Cc}]+$/u);
const community = z.object({id:z.uuid(),tags:z.array(z.object({name:z.string(),count:z.number()}))});
const contact = MUSICBRAINZ_CONTACT || 'https://github.com/oktijn';

async function names(id:string | null) {
  const key = id ? z.uuid().parse(id) : 'genres';
  const values = await cachedJson('.cache/vocabulary/' + key + '.json',async () => {
    const path = id ? 'release-group/' + id + '?inc=tags&fmt=json' : 'genre/all?fmt=txt';
    const result = await musicBrainzRequest('https://musicbrainz.org/ws/2/' + path,contact,false);
    if (!id) {
      const lines = z.string().trim().parse(result).split(/\r?\n/);
      return z.array(valid).min(100).parse(lines);
    }
    const group = community.parse(result);
    if (group.id !== id) throw new Error('Unexpected release group');
    return group.tags.filter(t => t.count > 0 && valid.safeParse(t.name).success).map(t=>t.name.trim());
  });
  return z.array(valid).parse(values);
}

export async function vocabulary(group:string | null) {
  const lists = await Promise.allSettled(group ? [names(null),names(group)] : [names(null)]);
  const tags = lists.flatMap(l => l.status === 'fulfilled' ? l.value : []);
  if (!tags.length) throw new LibraryError('MusicBrainz vocabulary unavailable. Please try again.',503);
  return {tags:[...dictionary(tags).values()].sort(),partial:lists.some(l=>l.status==='rejected')};
}

export async function verifyManualTags(command: Command) {
  if (command.action !== 'complete' && command.action !== 'edit') return;
  const data = command.action === 'complete' ? command.patch : command.data;
  const keys = ['genres','styles'] as const;
  if (!keys.some(k => data[k]?.some(v => !command.original[k].includes(v)))) return;
  const {tags} = await vocabulary(command.original.groupId);
  for (const key of keys) {
    if (!data[key]) continue;
    const values = canonicalTags(data[key],command.original[key],tags);
    if (!values) throw new LibraryError('Choose distinct MusicBrainz tags from the suggestions.',400);
    data[key] = values;
  }
}
