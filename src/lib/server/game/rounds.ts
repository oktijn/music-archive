import { randomInt, randomUUID } from 'node:crypto';
import { evaluate, type Round } from '../../music/game.ts';
import { normalize, type Release } from '../../music/release.ts';
import { savedTracks, tracklist } from '../metadata/index.ts';
import { digest } from '../cache.ts';
import type { Clip, PreviewProvider } from './previews.ts';

type Song = { row: Release; title: string; clip?: Clip };
const rounds = new Map<string, { song: Song; expires: number }>();
const recent: string[] = [];
const unavailable = new Map<string,number>();
function signature(song: Song) {
  return digest(normalize(song.row.artist + ' ' + song.title));
}

function pick(pool: Song[]) {
  const fresh = pool.filter(s => !recent.includes(signature(s)));
  if (fresh.length) return fresh[randomInt(fresh.length)];
  return pool.sort((a,b) => recent.indexOf(signature(a)) - recent.indexOf(signature(b)))[0];
}

async function fromCatalogue(rows: Release[]): Promise<Song | undefined> {
  const pool: Song[] = [];
  const available = [...rows];
  for (let i=0; i<24 && available.length && pool.length<60; i++) {
    const [row] = available.splice(randomInt(available.length),1);
    const list = await savedTracks(row).catch(() => null);
    for (const medium of list?.media ?? []) {
      for (const track of medium.tracks) if (track.title) pool.push({ row, title:track.title });
    }
  }
  if (pool.length) return pick(pool);
  const row = rows[randomInt(rows.length)];
  const list = await tracklist(row);
  return pick(list?.media.flatMap(m => m.tracks.filter(t => t.title).map(t => ({ row,title:t.title }))) ?? []);
}

function find(token: string) {
  const entry = rounds.get(token);
  if (!entry || entry.expires < Date.now()) throw new Error('Expired round');
  return entry.song;
}

function answers(song: Song) { return [song.title, song.clip?.artist || song.row.artist, song.row.title]; }

export async function begin(provider: PreviewProvider, rows: Release[], failed?: string): Promise<Round | null> {
  if (failed) {
    const last = rounds.get(failed);
    if (last?.song.clip) unavailable.set(last.song.clip.file, Date.now()+600000);
    rounds.delete(failed);
  }
  if (!rows.length) return null;
  const byId = new Map(rows.map(r => [r.id,r]));
  const pool = (await provider.clips()).flatMap(clip => {
    const row = byId.get(clip.releaseId);
    return row && (unavailable.get(clip.file) ?? 0) <= Date.now() ? [{ row, title:clip.title, clip }] : [];
  });
  const song = pool.length ? pick(pool) : await fromCatalogue(rows);
  if (!song) return null;
  const id = signature(song);
  const at = recent.indexOf(id);
  if (at >= 0) recent.splice(at,1);
  recent.push(id);
  if (recent.length > 32) recent.shift();
  const token = randomUUID();
  while (rounds.size >= 50) rounds.delete(rounds.keys().next().value!);
  rounds.set(token,{ song, expires:Date.now()+3600000 });
  const { genres,styles,year } = song.row;
  return {
    token, audio:!!song.clip,
    hints:[genres.join(' · '), styles.join(' · '), year ? Math.floor(year/10)*10+'s' : ''],
    clues:song.clip ? [] : answers(song).map(name => name.replace(/[\p{L}\p{N}]+/gu,
      word => word.length <= 1 ? '•' : word[0] + '·'.repeat(word.length-1)))
  };
}

export async function audio(provider: PreviewProvider, token: string) {
  const { clip } = find(token);
  if (!clip) throw new Error('Missing clip');
  return provider.audio(clip);
}

export function submit(token: string, guesses: string[]) {
  const song = find(token);
  rounds.delete(token);
  const aliases = song.clip ? [song.clip.titles, song.clip.artists, song.clip.albums] : [];
  const actual = answers(song);
  return { ...evaluate(guesses,actual,aliases), answers:actual, release:song.row.id };
}
