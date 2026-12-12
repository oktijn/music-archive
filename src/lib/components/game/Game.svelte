<script lang="ts">
  import { onMount } from 'svelte';
  import { initialScore, labels, scoreAfter, readScore, type Round, type Result } from '../../music/game.ts';
  import type { Release } from '../../music/release.ts';
  import Scope from '../display/Scope.svelte';
  import Artwork from '../Artwork.svelte';
  import { Player } from './player.ts';

  let { records }: { records:Release[] } = $props();
  const player = new Player();
  const statsKey = 'music-archive:quiz:1';
  const hints = ['Genre','Style','Decade'];
  let owned = $state(true), wishlist = $state(true);
  let stats = $state(initialScore);
  let guesses = $state(['','','']);
  let round = $state.raw<Round | null>(null);
  let result = $state.raw<Result | null>(null);
  let hint = $state(-1);
  let playing = $state(false), busy = $state(false), ready = $state(false);
  let message = $state(''), storageError = $state(false);
  let request: AbortController;
  const release = $derived(result && records.find(row => row.id === result?.release));

  async function send(data: object, signal: AbortSignal) {
    const response = await fetch('/api/game',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(data),signal});
    if (!response.ok) throw new Error('Unavailable');
    return response.json();
  }

  async function next() {
    request?.abort();
    request = new AbortController();
    const { signal } = request;
    player.reset();
    busy = true;
    playing = ready = false;
    message = '';
    round = result = null;
    guesses = ['','',''];
    hint = -1;
    let failed: string | undefined;
    try {
      for (let attempt=0;attempt<6;attempt++) {
        const data: Round | null = await send({owned,wishlist,failed},signal);
        if (signal.aborted) return;
        round = data;
        if (!data) { message = 'No matching tracks. Try another source.'; return; }
        if (!data.audio) return;
        try {
          const running = await player.load(data.token);
          if (signal.aborted) return;
          ready = true;
          if (running) await togglePlayback();
          return;
        } catch {
          if (signal.aborted) return;
          failed = data.token;
        }
      }
      message = 'No playable preview. Check local files.';
      round = null;
    } catch { if (!signal.aborted) message = 'Track unavailable. Try again.'; }
    finally { if (!signal.aborted) busy = false; }
  }

  async function togglePlayback() {
    if (playing) {
      await player.pause();
      playing = false;
    } else {
      try {
        await player.play(() => playing = false);
        playing = true;
      } catch {
        message = 'Playback unavailable. Check your audio settings.';
      }
    }
  }

  function switchSource(collection: boolean) {
    if (collection) owned = !owned;
    else wishlist = !wishlist;
    if (!owned && !wishlist) { owned = !collection; wishlist = collection; }
    next();
  }

  async function check() {
    if (!round || result || busy) return;
    busy = true;
    const signal = request.signal;
    try {
      const outcome: Result = await send({token:round.token,guesses},signal);
      if (signal.aborted) return;
      result = outcome;
      player.fade();
      playing = ready = false;
      stats = scoreAfter(stats,outcome.points);
      try { localStorage.setItem(statsKey,JSON.stringify(stats)); }
      catch { storageError = true; }
    } catch { if (!signal.aborted) message = 'Round interrupted. Start a new round.'; }
    finally { if (!signal.aborted) busy = false; }
  }

  onMount(() => {
    try { stats = readScore(localStorage.getItem(statsKey)); } catch { storageError = true; }
    next();
    return () => { request.abort(); player.dispose(); };
  });
</script>

<div class="deck">
  <section class="display">
    <Scope {player} {playing} />
    <div class="transport">
      <button class="play" disabled={!ready || busy} aria-label={playing ? 'Pause preview' : 'Play preview'}
        onclick={togglePlayback}><span>{playing ? 'Ⅱ' : '▶'}</span></button>
      <div class="sources">
        <button class="btn" aria-pressed={owned} onclick={() => switchSource(true)}><i class="lamp"></i>Collection</button>
        <button class="btn" aria-pressed={wishlist} onclick={() => switchSource(false)}><i class="lamp"></i>Wishlist</button>
      </div>
      <div class="vents"></div>
    </div>
  </section>
  <section class="quiz">
    <h2 class="eyebrow">Name that track</h2>
    <div class="score" title={stats.rounds + ' rounds · ' + stats.perfect + ' perfect'}>
      <span>Points <b>{stats.total}</b></span>
      <span>Streak <b>{stats.streak}</b></span>
      <span>Best <b>{stats.best}</b></span>
    </div>
    {#if storageError}<small>Scores are available for this visit only.</small>{/if}
    {#if message}
      <p role="alert">{message}</p>
      <button class="btn primary" onclick={next}>New round</button>
    {:else if result}
      <div class="answer" aria-live="polite">
        {#if release}<div class="cover"><Artwork {release} eager /></div>{/if}
        <p>{result.points ? '+' + result.points + (result.points === 1 ? ' point' : ' points') : 'Round missed'}</p>
        {#each result.answers as answer, i}
          <div class:correct={result.correct[i]}><span class="sr-only">{labels[i]}</span>
            <b aria-label={result.correct[i] ? 'Correct' : 'Incorrect'}>{result.correct[i] ? '✓' : '×'}</b> {answer}</div>
        {/each}
      </div>
      <button class="btn primary" onclick={next}>Next round</button>
    {:else}
      <form onsubmit={e => {e.preventDefault();check()}}>
        <div class="mode" role="status">{busy ? 'Tuning…' : round?.audio ? (playing ? 'Listening' : 'Press play for a preview') :
          'Silent clues · No local preview'}</div>
        {#each labels as label,i}
          <input aria-label={label} autocomplete="off" maxlength="250" placeholder={label} bind:value={guesses[i]} />
          {#if round?.clues[i]}<span class="mask">{round.clues[i]}</span>{/if}
        {/each}
        <div class="hints">
          {#each hints as label,i}
            <button type="button" class="btn" disabled={!round?.hints[i]} aria-pressed={hint===i}
              onclick={() => hint=hint===i ? -1 : i}>{label}</button>
          {/each}
        </div>
        {#if hint !== -1}<span class="hint">{round?.hints[hint]}</span>{/if}
        <button type="submit" class="btn primary" disabled={!round || busy}>Submit guesses</button>
      </form>
    {/if}
  </section>
</div>

<style>
  .deck {display:grid;grid-template-columns:minmax(0,1.9fr) minmax(294px,1fr);gap:var(--gap);margin-top:var(--gap)}
  .display,.quiz,form {display:flex;flex-direction:column;min-width:0}
  .display :global(.scope),.quiz {border:6px solid #252423;box-shadow:var(--bezel),0 1px 2px #fff8}
  .transport,.sources,.hints,.score {display:flex;align-items:center;gap:7px}
  .transport {padding:20px 4px 0;gap:23px}
  .sources {padding:5px;border-radius:4px;background:#1a1b19;box-shadow:var(--bezel)}
  .play {flex:none;width:62px;height:62px;border-radius:50%;border:3px solid #232421;
    background:conic-gradient(#fff,#8d8a82,#fff,#a7a5a0,#f1f1e9,#777770,#fff);color:#353531;
    box-shadow:inset 0 0 0 2px #ffffffe6,1px 3px 4px #0009,inset 0 -3px 4px #0009;font-size:19px}
  .play:active {transform:translateY(2px)}
  .vents {flex:1;height:24px;background:repeating-linear-gradient(90deg, #1d1b19 0 3px,#e6e3d8 3px 5px,transparent 5px 9px)}
  .quiz {padding:clamp(14px,1.55vw,24px);background:var(--glass);border-radius:5px;gap:14px}
  h2 {color:var(--gold);font-size:14px}
  .score {justify-content:space-between;font:11px var(--mono);text-transform:uppercase;color:#b8c2bb;
    border-block:1px solid #bebea02a;padding:10px 0}
  .score b {font-weight:400;font-size:17px;color:var(--amber)}
  form {gap:9px;flex:1}
  input {background:#191f1e;font:15px var(--mono)}
  .mode,.mask,.hint {font:12px var(--mono);color:#adc5b9;overflow-wrap:anywhere}
  .mask {color:#ebc17d;letter-spacing:.13em;margin:-5px 0 1px 4px}
  .hints .btn {flex:1;min-height:29px;font-size:12px;padding:0 6px}
  .primary {margin-top:auto}
  .answer {display:grid;gap:9px;overflow-wrap:anywhere}
  .cover {width:112px}
  .answer b {color:#ff8571}
  .answer .correct b,.answer p {color:#95e4bb}
  @media(max-width:850px){.deck{grid-template-columns:1fr}.transport{gap:14px}.play{width:50px;height:50px}.sources .btn{font-size:12px;padding:0 7px}}
</style>
