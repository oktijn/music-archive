<script lang="ts">
  import { untrack } from 'svelte';
  import { imageUrl, coverUrl } from '../music/metadata.ts';
  import type { ReleaseData } from '../music/release.ts';
  import { getArtwork } from './artwork.svelte.ts';

  let { release, size = 250, large = false, eager = false }: {
    release: Pick<ReleaseData, 'artist' | 'title' | 'artwork' | 'groupId'> & { id?: string };
    size?: 100 | 250 | 500 | 1200;
    large?: boolean;
    eager?: boolean;
  } = $props();

  const cache = getArtwork();
  let failed = $state('');
  const key = $derived(release.id ? cache.url(release.id) : '');
  const remote = $derived(release.artwork || (release.groupId ? coverUrl(release.groupId) : ''));
  const src = $derived(key ? ((large && cache.images.get(key + '&large')?.src) || cache.images.get(key)?.src)
    : /^https:\/\//i.test(remote) ? imageUrl(remote, size) : '');

  $effect(() => {
    const id = release.id;
    if (!key || !id) return;
    const row = { id, artwork: release.artwork };
    const detail = large;
    untrack(() => {
      cache.load(row);
      if (detail) cache.load(row, true);
    });
  });
</script>

<div class="art">
  {#if src && failed !== src}
    <img {src} referrerpolicy="no-referrer" alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" onerror={() => failed = src} />
  {:else}
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke="currentColor">
        {#each [36,32,28,24,12,2] as r}<circle cx="50" cy="50" {r} />{/each}
      </g>
    </svg>
  {/if}
</div>

<style>
  .art { position: relative; aspect-ratio: 1; background: #1c1d1b; color: #777267; }
  img, svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: contain; }
</style>
