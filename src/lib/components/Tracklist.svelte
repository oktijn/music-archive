<script lang="ts">
  import { onMount } from 'svelte';
  import { duration, side, type Tracklist } from '../music/tracks.ts';

  import type { Release } from '../music/release.ts';
  import { getTracks } from './tracks.ts';

  let { release }: { release: Release } = $props();
  let tracks = $state.raw<Tracklist | null>();
  let error = $state(false);

  async function load() {
    error = false;
    try { tracks = await getTracks(release); }
    catch { error = true; }
  }
  onMount(() => { load(); });
</script>

<section>
  <div class="top">
    <h3 class="eyebrow">Tracklist</h3>
    {#if tracks?.runtime}<span class="time">Total {duration(tracks.runtime)}</span>{/if}
  </div>
  {#if error}
    <p role="alert">Tracklist temporarily unavailable. <button class="link" onclick={load}>Try again</button></p>
  {:else if tracks === undefined}
    <p class="loading" role="status">Looking up tracks…</p>
  {:else if !tracks}
    <p>No reliable tracklist match.</p>
  {:else}
    {#if tracks.edition}<p>Matched edition</p>
    {:else if release.status === 'Owned' && release.editionYear}<p>Album tracklist · Pressing unverified</p>
    {:else}<p>Album tracklist</p>{/if}
    {#each tracks.media as disc}
      {#if tracks.media.length > 1}
        <h4>{disc.format?.includes('Vinyl') ? 'Record' : 'Disc'} {disc.position}</h4>
      {/if}
      <ol>
        {#each disc.tracks as track, i}
          {@const group = side(track.number)}
          <li>
            {#if group && group !== side(disc.tracks[i-1]?.number ?? '')}<strong>Side {group}</strong>{/if}
            <span class="number">{track.number}</span>
            <span>{track.title}</span>
            {#if track.length}<span class="time">{duration(track.length)}</span>{/if}
          </li>
        {/each}
      </ol>
    {/each}
  {/if}
</section>

<style>
  .loading { animation: pulse 1.4s ease-in-out infinite alternate; }
  @keyframes pulse { from {opacity:.55} to {opacity:1} }
  section { min-width:0; }
  .top { display:flex; justify-content:space-between; align-items:center; gap:5px; }
  .top .time { color:var(--amber); }
  p { color:var(--muted); font-size:13px; margin:9px 0 15px; }
  ol { padding:0; margin:0; list-style:none; }
  h4,strong { font:600 12px var(--mono); color:var(--amber); margin:12px 0 8px; }
  strong { grid-column:1/-1; margin:5px 0; }
  li { border-top:var(--rule); font-size:14px; padding:9px 0; display:grid;
    grid-template-columns:30px minmax(0,1fr) auto; gap:8px; align-items:baseline; }
  .time, .number { color:var(--muted); font:13px var(--mono); }
</style>
