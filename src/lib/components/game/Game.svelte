<script lang="ts">
  import { onMount, tick } from 'svelte';
  import { getArtwork } from '../artwork.svelte.ts';
  import { artHint, albumId, eligible, draw, initialScore, outcome, points, readScore, scoreAfter, scoreKey, trackHint } from '../../music/game.ts';
  import type { Release } from '../../music/release.ts';
  import { getTracks } from '../tracks.ts';
  import Artwork from '../Artwork.svelte';
  import Picker from './Picker.svelte';

  let { records }: { records: Release[] } = $props();
  import {api,platform} from '../platform.ts';
  const app=platform();
  const storage=$derived(scoreKey+':'+(app.session.user?.id??'guest'));
  function persist(){
    if(app.session.user) api('game',score,'PUT').catch(()=>storageError=true);
    try {localStorage.setItem(storage,JSON.stringify(score))}
    catch {storageError=true}
  }
  let owned = $state(true), wishlist = $state(true), storageError = $state(false);
  let score = $state(initialScore());
  let round = $state.raw<Release>();
  let guess = $state.raw<Release | null>(null);
  let guesses = $state<string[]>([]);
  let result = $state<number | null>(null);
  let tracks = $state<string[]>();
  let form = $state<HTMLFormElement>();
  let seen: string[] = [];
  const pool = $derived(eligible(records, owned, wishlist));
  const attempt = $derived(guesses.length + Number(result === null));
  const stage = $derived(result === null ? attempt : points.length);
  const artwork = getArtwork();
  const hint = $derived(artHint(attempt,result !== null));
  let failedHint = $state('');
  const showTracks = $derived(stage >= 3);
  const fixed = $derived(guesses.length > 0 && result === null);

  function next() {
    guess = result = null;
    guesses = [];
    tracks = undefined;
    round = draw(pool, seen);
    if (!round) return;
    seen = [albumId(round), ...seen].slice(0, 12);
    try { localStorage.setItem(storage + ':seen', JSON.stringify(seen)); }
    catch { storageError = true; }
  }

  $effect(() => {
    const row = round;
    if (!row || !showTracks) return;
    let live = true;
    getTracks(row).then(list => { if (live) tracks = trackHint(list, row.title); },
      () => { if (live) tracks = []; });
    return () => { live = false; };
  });

  async function submit(selected: Release | null) {
    if (!round || result !== null) return;
    const n = attempt;
    result = outcome(round, selected, n);
    guesses.push(selected ? selected.title + ' · ' + selected.artist : 'Skipped');
    guess = null;
    if (result !== null) {
      score = scoreAfter(score, n, result > 0);
      persist();
    }
    await tick();
    form?.querySelector<HTMLButtonElement>('button[type="submit"]')?.focus({preventScroll:true});
  }

  $effect(()=>{
    if(!round && pool.length)next();
    if(round && !pool.some(row=>row.id===round?.id))next();
  });

  onMount(() => {
    try {
      const actor=app.session.user;
      score=actor?.score??initialScore();
      const backup=readScore(localStorage.getItem(storage)??(actor?.imported?localStorage.getItem(scoreKey):null));
      if(backup.rounds>score.rounds){score=backup;persist()}
      const ids = JSON.parse(localStorage.getItem(storage + ':seen') || '[]');
      if (Array.isArray(ids)) seen = ids.filter(x => typeof x === 'string').slice(0,12);
    } catch { storageError = true; }
    if(!round)next();
  });
</script>

<section class="instrument game">
  <header>
    <h2>Guess the album</h2>
    <div class="sources">
      <button class="btn" aria-pressed={owned} disabled={fixed || !wishlist}
        onclick={() => {owned = !owned; next()}}><i class="lamp"></i>Collection</button>
      <button class="btn" aria-pressed={wishlist} disabled={fixed || !owned}
        onclick={() => {wishlist = !wishlist; next()}}><i class="lamp"></i>Wishlist</button>
    </div>
  </header>
  {#if round}
    <div class="screen">
      <div class="cover">
        {#if hint === 'cover'}<Artwork release={round} eager />
        {:else if hint === 'hidden'}<span>?</span>
        {:else}
          {@const url = artwork.url(round.id) + '&hint=' + hint}
          {#if failedHint === url}<small>Artwork unavailable</small>
          {:else}
            <img class:blurred={hint === 'blur'} src={url} draggable="false" onerror={()=>failedHint=url}
              alt={hint === 'blur' ? 'Defocused cover' : 'Dominant cover color'} />
          {/if}
        {/if}
      </div>
      <div class="clues" aria-live="polite">
        {#if result !== null}
          <div class="eyebrow">{result ? 'Correct · +' + result + (result === 1 ? ' point' : ' points') : 'Round over · 0 points'}</div>
          <h3>{round.title} — {round.artist}</h3>
        {:else}
          <div class="eyebrow">Attempt {attempt} of {points.length} · {points[attempt-1]} {attempt === 6 ? 'point' : 'points'}</div>
        {/if}
        <p><b>Genre</b> {round.genres.join(' · ') || 'Unknown'}</p>
        <p><b>Style</b> {round.styles.join(' · ') || 'Unknown'}</p>
        {#if stage >= 2}<p><b>Year</b> {round.year ?? 'Unknown'}</p>{/if}
        {#if stage >= 4}<p><b>Tracks</b> {tracks?.join('  /  ') || (tracks ? 'Unavailable' : 'Looking up tracks…')}</p>{/if}
        {#if stage === 6 && result === null}<p><b>Artist</b> {round.artist}</p>{/if}
      </div>
      <ol aria-label="Attempts">
        {#each points as _, i}
          <li class:current={i + 1 === attempt} title={guesses[i]}><span>{i+1}</span><div class="truncate">{guesses[i] ?? '—'}</div></li>
        {/each}
      </ol>
    </div>
    <form bind:this={form} onsubmit={e => {e.preventDefault(); if (result === null) submit(guess); else next()}}>
      {#if result === null}
        {#key round.id + ':' + attempt}<Picker {pool} bind:guess />{/key}
        <button type="submit" class="btn primary" title={guess ? 'Check album' : 'Skip without a selection'}>Submit</button>
        <button type="button" class="btn" onclick={() => submit(null)}>Skip</button>
      {:else}<button type="submit" class="btn primary">Next album</button>{/if}
    </form>
  {:else}
    <p>No albums in this source.</p>
  {/if}
  <div class="score">{score.total} {score.total === 1 ? 'point' : 'points'} · Streak {score.streak} · Best {score.best} · {score.wins}/{score.rounds} won</div>
  {#if storageError}<p role="status">Score sync unavailable. Scores may not persist.</p>{/if}
</section>

<style>
  .instrument:has(:global([aria-expanded=true])) {z-index:4}
  header,.sources,form {display:flex;flex-wrap:wrap;gap:8px}
  form {margin-block:14px}
  .screen {background:var(--glass);border:4px solid #191a18;box-shadow:var(--bezel);border-radius:4px;
    padding:18px;display:grid;grid-template-columns:clamp(125px,15vw,184px) minmax(0,1fr) 24%;align-items:center;gap:var(--gap)}
  .cover {aspect-ratio:1;overflow:hidden;pointer-events:none;background:#191e1b;box-shadow:var(--bezel)}
  .cover span {display:grid;height:100%;place-content:center;color:#696e63;font:italic 68px Georgia,serif}
  .cover img {width:100%;height:100%;display:block}
  .cover small {display:grid;height:100%;place-content:center;text-align:center}
  .blurred {filter:blur(16px);transform:scale(1.38)}
  .clues {font:14px/1.55 var(--mono);overflow-wrap:anywhere}
  .eyebrow,h3 {color:var(--amber);margin-bottom:10px}
  b {color:#b4d7cb;font-weight:400;display:inline-block;width:64px}
  ol {padding:0;margin:0;list-style:none;font:12px var(--mono);color:var(--muted)}
  li {display:flex;align-items:center;gap:10px;padding:6px;border-bottom:var(--rule)}
  .current {color:var(--amber)}
  .score,.instrument > p {font:600 13px/1.6 var(--mono);color:#322f29;text-shadow:0 1px #fff8}
  @media(max-width:850px){
    .screen {grid-template-columns:105px 1fr;padding:12px}
    ol {grid-column:1/-1;display:grid;grid-template-columns:repeat(3,minmax(0,1fr))}
    .clues {font-size:12px}
    form :global(.picker){flex-basis:100%}
  }
  @media(max-width:490px){.screen{grid-template-columns:minmax(0,1fr)}.cover{width:128px;margin:auto}}
</style>
