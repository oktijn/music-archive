<script lang="ts">
  import { euro, displayDate, daysLeft, type Release } from '../music/release.ts';
  import Package from './Package.svelte';
  import Tracklist from './Tracklist.svelte';
  import { getArtwork } from './artwork.svelte.ts';
  import Viewer from './Viewer.svelte';

  import {platform} from './platform.ts';
  const app=platform();
  let { release, upload }: { release: Release; upload: () => void } = $props();
  const owned = $derived(release.status === 'Owned');
  const cache = getArtwork();
  const key = $derived(cache.url(release.id));
  const image = $derived(cache.images.get(key + '&large'));
  let zoomed = $state(false);
  let cover = $state<HTMLButtonElement>()!;
  const info = $derived([
    [owned ? 'Format' : 'Saved format', release.format], ['Release type', release.type],
    ['Released', release.year], ['Edition', release.editionYear],
    ['Label', release.labels.join(' · ')], ['Genre', release.genres.join(' · ')],
    ['Style', release.styles.join(' · ')],
    ['Acquired', owned && release.acquired && displayDate(release.acquired)],
    ['Est. value', owned && release.value !== null && euro.format(release.value)]
  ]);
</script>

<header>
  <div><h2 id="modal-heading">{release.title || 'Untitled'}</h2><p>{release.artist || 'Unknown artist'}</p></div>
</header>
{#if release.deletedAt}
  <p class="notice">Deleted {displayDate(release.deletedAt)} · {daysLeft(release.deletedAt)} days left to restore</p>
{/if}
<div class="details">
  <Tracklist {release} />
  <div>
    <button class="art-target" data-cover bind:this={cover} aria-label="Enlarge artwork"
      disabled={!image && !cache.images.get(key)} onclick={() => zoomed = true}>
      <Package {release} large />
    </button>
    <div class="tools">
      {#if image && Math.max(image.naturalHeight,image.naturalWidth) < 600}
        <small>Low resolution · {image.naturalWidth} × {image.naturalHeight}</small>
      {/if}
      {#if app.room.self && !release.deletedAt}<button class="link push" onclick={upload}>{image || cache.images.get(key) ? 'Replace cover' : 'Upload cover'}</button>{/if}
    </div>
    {#if zoomed}<Viewer {release} {cover} close={() => zoomed = false} />{/if}
    <dl>
      {#each info as [label, value]}
        {#if value}<dt>{label}</dt><dd>{value}</dd>{/if}
      {/each}
    </dl>
  </div>
</div>

<style>
  header { display:flex; align-items:flex-start; justify-content:space-between; gap:20px; margin: 0 36px 22px 0; }
  h2 { font-size:26px; }
  p { margin-top:5px; color:var(--muted); }
  .art-target {display:block;width:100%;cursor:zoom-in;transform-origin:top left}
  .tools {display:flex;align-items:center;gap:6px;margin-top:12px}
  .tools small {color:var(--amber);font-size:11px}
  .tools .link {color:var(--muted);font-size:12px}
  .details { display:grid; grid-template-columns:minmax(0,1fr) 40%;align-items:start; gap:var(--s6); }
  dl { display:grid; grid-template-columns:max-content 1fr; margin:22px 0 0; font-size:14px; }
  dt,dd { border-top:var(--rule); padding:6px 0; margin:0; }
  dt { padding-right:18px; color:var(--muted); }
  @media(max-width:620px) {
    .details { grid-template-columns:minmax(0,1fr); }
    .details > div { grid-row:1;max-width:315px; width:100%; margin:auto; }
    h2 {font-size:21px;}
  }
</style>
