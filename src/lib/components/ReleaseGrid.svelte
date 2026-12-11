<script lang="ts">
  import type { Release } from '../music/release.ts';
  import Artwork from './Artwork.svelte';

  let { records, open }: { records: Release[]; open: (release: Release) => void } = $props();
</script>

<div class="covers">
  {#each records as release, i (release.id)}
    <button class="sleeve" onclick={() => open(release)} title={release.artist + ' — ' + release.title}>
      <Artwork {release} eager={i < 6} />
      <strong class="truncate">{release.title || 'Untitled'}</strong>
      <span class="truncate">{release.artist || 'Unknown artist'}</span>
      <small>
        {#if release.format}<span class="format">{release.format}</span>{/if}
        {release.year ?? ''}
        {#if release.priority}<span class="priority">P{release.priority}</span>{/if}
        {#if release.rating}<span class="rating">★ {release.rating}</span>{/if}
      </small>
    </button>
  {/each}
</div>

<style>
  .covers { display: grid; grid-template-columns: repeat(6, minmax(0,1fr)); gap: var(--s6) var(--gap); }
  .sleeve { display: block; align-self: start; text-align: left; min-width: 0; }
  strong, .sleeve > span { display: block; }
  strong { margin: 10px 0 2px; font-size: 15px; letter-spacing: -.025em; }
  .sleeve > span { font-size: 14px; color: var(--muted); }
  .sleeve:hover strong { text-decoration: underline; text-underline-offset: 3px; }
  small { display: flex; align-items: center; gap: 8px; margin-top: 7px; color: var(--muted); font: 12px var(--mono); }
  .rating, .priority { margin-left: auto; color: var(--ink); }
  @media(max-width: 980px) { .covers { grid-template-columns: repeat(4, minmax(0,1fr)); } }
  @media(min-width: 641px) and (max-width: 980px) { .covers:has(> :nth-child(6):last-child) { grid-template-columns: repeat(3,minmax(0,1fr)); } }
  @media(max-width: 640px) { .covers { grid-template-columns: repeat(3, minmax(0,1fr)); } }
  @media(max-width: 520px) { .covers { grid-template-columns: repeat(2, minmax(0,1fr)); } }
</style>
