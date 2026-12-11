<script lang="ts">
  import { imageUrl, coverUrl } from '../music/metadata.ts';
  import type { ReleaseData } from '../music/release.ts';

  let { release, size = 500, eager = false }: {
    release: Pick<ReleaseData, 'artist' | 'title' | 'artwork' | 'groupId'> & { id?: string };
    size?: 100 | 250 | 500 | 1200;
    eager?: boolean;
  } = $props();

  let failed = $state('');
  let loaded = $state('');
  const source = $derived(release.artwork || (release.groupId ? coverUrl(release.groupId) : ''));
  const lookup = $derived(release.id ? '/api/artwork?' + new URLSearchParams({
    id: release.id, size: String(size), title: release.title, artist: release.artist
  }) : '');
  const src = $derived(source && /^https:\/\//i.test(source) ? imageUrl(source, size) : lookup);
</script>

<div class="art">
  {#if !src || loaded !== src}
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <g fill="none" stroke="currentColor" stroke-width="1.2">
        <circle cx="50" cy="50" r="36"/><circle cx="50" cy="50" r="31"/>
        <circle cx="50" cy="50" r="26"/><circle cx="50" cy="50" r="13"/>
        <circle cx="50" cy="50" r="2" fill="currentColor"/>
      </g>
    </svg>
  {/if}
  {#if src && failed !== src}
    {#key src}
      <img {src} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async"
        onload={() => loaded = src} onerror={() => failed = src} />
    {/key}
  {/if}
</div>

<style>
  .art { position: relative; aspect-ratio: 1; background: var(--recess); color: var(--line-dark); }
  .art::after { content: ''; position: absolute; inset: 0; border: 1px solid #2222; pointer-events: none; }
  img, svg { position: absolute; inset: 0; width: 100%; height: 100%; display: block; object-fit: contain; }
</style>
