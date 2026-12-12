import { afterEach, expect, it, vi } from 'vitest';
import { Player } from '../src/lib/components/game/player.ts';
import { blankRelease } from '../src/lib/music/release.ts';
import type { PreviewProvider } from '../src/lib/server/game/previews.ts';

vi.mock('$app/env/private', () => ({ MUSICBRAINZ_CONTACT:'' }));
afterEach(() => vi.unstubAllGlobals());

it('keeps the identity server-side until submission and accepts explicit alternate titles', async () => {
  const { begin, submit, audio } = await import('../src/lib/server/game/rounds.ts');
  const row = { ...blankRelease('Owned'), id:'r1', deletedAt:null, artist:'Fixture', title:'Example' };
  const provider: PreviewProvider = {
    clips:async () => ['First','Second'].map(title => ({
      releaseId:'r1', title, titles:['Alias'], artists:[], albums:[], file:title+'.wav'
    })),
    audio:async () => new Uint8Array([5])
  };
  const round = (await begin(provider,[row]))!;
  expect(round).toMatchObject({audio:true,clues:[]});
  expect(JSON.stringify(round)).not.toMatch(/Fixture|First|Second/);
  expect(await audio(provider,round.token)).toEqual(new Uint8Array([5]));
  const outcome = submit(round.token,['Alias','Fixture','Example']);
  expect(outcome.points).toBe(6);
  expect(() => submit(round.token,['','',''])).toThrow();
  const next = (await begin(provider,[row]))!;
  expect(submit(next.token,['','','']).answers[0]).not.toEqual(outcome.answers[0]);
});

it('disconnects audio, stops preview sources and closes the audio context on navigation', async () => {
  const stop = vi.fn(), close = vi.fn(), disconnect = vi.fn(), fade = vi.fn();
  const node = { connect:vi.fn().mockReturnThis(), disconnect, start:vi.fn(), stop,
    gain:{ setValueAtTime:vi.fn(), linearRampToValueAtTime:fade, cancelScheduledValues:vi.fn() } };
  vi.stubGlobal('AudioContext',class {
    state='running'; currentTime=1; close=close;
    createBufferSource=()=>node;
    createGain=()=>node;
    createAnalyser=()=>node;
    decodeAudioData=async()=>({ duration:9 });
  });
  vi.stubGlobal('fetch',async()=>new Response(new Uint8Array([0])));
  const player = new Player();
  expect(await player.load('round')).toBe(true);
  await player.play(() => {});
  expect(node.start).toHaveBeenCalledOnce();
  player.fade();
  expect(fade).toHaveBeenLastCalledWith(0,1.62);
  player.dispose();
  expect(stop).toHaveBeenCalled();
  expect(disconnect).toHaveBeenCalledTimes(3);
  expect(player.analyser).toBeUndefined();
  expect(close).toHaveBeenCalledOnce();
});
