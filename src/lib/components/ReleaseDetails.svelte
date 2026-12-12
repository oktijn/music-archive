<script lang="ts">
  import { euro, displayDate, daysLeft, type Release } from '../music/release.ts';
  import Package from './Package.svelte';
  import Tracklist from './Tracklist.svelte';
  import Icon from './Icon.svelte';

  let { release }: { release: Release } = $props();
  const owned = $derived(release.status === 'Owned');
  const status = $derived(owned ? 'Collection' : 'Wishlist');
  const info = $derived([
    ['Format', release.format], ['Release type', release.type],
    ['Released', release.year], ['Edition', release.editionYear],
    ['Label', release.labels.join(' · ')], ['Genre', release.genres.join(' · ')],
    ['Style', release.styles.join(' · ')],
    ['Acquired', owned && release.acquired && displayDate(release.acquired)],
    ['Est. value', owned && release.value !== null && euro.format(release.value)]
  ]);
</script>

<header>
  <div><h2 id="modal-heading">{release.title || 'Untitled'}</h2><p>{release.artist || 'Unknown artist'}</p></div>
  <span class="status" role="img" aria-label={status} title={status}>
    {#if owned}
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" width="21" aria-hidden="true">
        <path d="M3 9h18v12H3zM5 9V3h3v6m2 0V2h3v7m4 0-2-5 3-1 2 6M9 13h6"/>
      </svg>
    {:else}<Icon name="list" size={21} />{/if}
    <span>{status}</span>
  </span>
</header>
{#if release.deletedAt}
  <p class="notice">Deleted {displayDate(release.deletedAt)} · {daysLeft(release.deletedAt)} days left to restore</p>
{/if}
<div class="details">
  <div>
    <Package {release} large />
    <dl>
      {#each info as [label, value]}
        {#if value}<dt>{label}</dt><dd>{value}</dd>{/if}
      {/each}
    </dl>
  </div>
  <Tracklist id={release.id} />
</div>

<style>
  header { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; margin: 0 36px 22px 0; }
  h2 { font-size:26px; }
  p { margin-top:5px; color:var(--muted); }
  .status { display:flex; align-items:center; gap:8px; color:var(--amber); font:12px var(--mono); }
  .details { display:grid; grid-template-columns:40% minmax(0,1fr); gap:var(--s6); }
  dl { display:grid; grid-template-columns:max-content 1fr; margin:22px 0 0; font-size:14px; }
  dt,dd { border-top:var(--rule); padding:6px 0; margin:0; }
  dt { padding-right:18px; color:var(--muted); }
  @media(max-width:620px) {
    .details { grid-template-columns:minmax(0,1fr); }
    .details > div { max-width:315px; width:100%; margin:auto; }
    h2 {font-size:21px;}
    .status span {display:none;}
  }
</style>
