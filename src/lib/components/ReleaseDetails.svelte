<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { euro, displayDate, daysLeft } from '../music/release.ts';
  import Artwork from './Artwork.svelte';

  let { release }: { release: Release } = $props();
  const info = $derived([
    ['Format', release.format], ['Release type', release.type],
    ['Released', release.year], ['Edition', release.editionYear],
    ['Label', release.labels.join(' · ')], ['Genre', release.genres.join(' · ')],
    ['Style', release.styles.join(' · ')],
    ...(release.status === 'Owned' ? [
      ['Acquired', release.acquired && displayDate(release.acquired)],
      ['Rating', release.rating ? '★ ' + release.rating + ' / 5' : null],
      ['Est. value', release.value !== null ? euro.format(release.value) : null]
    ] : [['Priority', release.priority === 1 ? '1 · Highest' : release.priority]])
  ]);
</script>

{#if release.deletedAt}
  <p class="notice">Deleted {displayDate(release.deletedAt)} · {daysLeft(release.deletedAt)} days left to restore</p>
{/if}
<div class="details">
  <div>
    <Artwork {release} size={1200} eager />
    <div class="source">
      {#if release.artwork}
        <a href={release.artwork} target="_blank" rel="noreferrer">Original artwork ↗</a>
      {:else}
        Artwork lookup via Cover Art Archive
      {/if}
    </div>
  </div>
  <div>
    <span class="eyebrow">{release.status}</span>
    <h2>{release.title || 'Untitled'}</h2>
    <p>{release.artist || 'Unknown artist'}</p>
    <dl>
      {#each info as [label, value]}
        <dt>{label}</dt><dd>{value || '—'}</dd>
      {/each}
    </dl>
    <div class="source">
      {#if release.groupId}<a href={'https://musicbrainz.org/release-group/' + release.groupId} target="_blank" rel="noreferrer">MusicBrainz ↗</a>{/if}
      {#if release.releaseId}<a href={'https://musicbrainz.org/release/' + release.releaseId} target="_blank" rel="noreferrer">Edition ↗</a>{/if}
      {#if release.discogsId}<a href={'https://www.discogs.com/release/' + release.discogsId} target="_blank" rel="noreferrer">Discogs ↗</a>{/if}
    </div>
  </div>
</div>

<style>
  .details { display: grid; grid-template-columns: 45% minmax(0,1fr); gap: var(--s6); overflow-wrap: anywhere; }
  h2 { font-size: 25px; margin: 6px 0; }
  p { color: var(--muted); }
  dl { display: grid; grid-template-columns: max-content 1fr; font-size: 14px; margin: 16px 0 0; }
  dt, dd { border-top: var(--rule); padding-block: 6px; margin: 0; }
  dt { padding-right: 22px; color: var(--muted); }
  .source { color: var(--muted); font-size: 12px; margin-top: 10px; display: flex; flex-wrap: wrap; gap: 12px; }
  .source a { text-decoration: underline; }
  @media(max-width: 580px) {
    .details { grid-template-columns: minmax(0,1fr); gap: var(--s4); }
    .details > div:first-child { width: min(100%, 265px); margin-inline: auto; }
  }
</style>
