<script lang="ts">
  import type { Album } from '../music/metadata.ts';
  import Artwork from './Artwork.svelte';
  import Icon from './Icon.svelte';

  let { choose }: { choose: (album?: Album) => void } = $props();
  let query = $state('');
  let busy = $state(false);
  let error = $state('');
  let results = $state.raw<Album[]>();

  async function search(event: SubmitEvent) {
    event.preventDefault();
    if (!query.trim() || busy) return;
    busy = true;
    results = undefined;
    error = '';
    try {
      const response = await fetch('/api/metadata?' + new URLSearchParams({ term: query.trim() }));
      if (!response.ok) throw new Error();
      results = await response.json();
    } catch {
      error = 'MusicBrainz is busy or unavailable. Try again or enter the release manually.';
    } finally {
      busy = false;
    }
  }
</script>

<form onsubmit={search}>
  <label class="search"><Icon name="search" />
    <input required maxlength="150" placeholder="Artist or release title" aria-label="Artist or release title"
      type="search" bind:value={query} />
  </label>
  <button class="btn primary" disabled={busy || !query.trim()}>Search</button>
</form>
<div class="below">
  <span>Search <a href="https://musicbrainz.org/" target="_blank" rel="noreferrer">MusicBrainz</a></span>
  <button class="link" onclick={() => choose()}>Enter manually <Icon name="right" /></button>
</div>
{#if busy}
  <p class="empty" role="status">Finding releases…</p>
{:else if error}
  <p class="notice" role="alert">{error}</p>
{:else if results}
  {#each results as album (album.groupId)}
    <button class="result" onclick={() => choose(album)}>
      <Artwork release={album} size={100} />
      <span>
        <strong>{album.title}</strong>
        <span>{album.artist}</span>
        <small>{[album.year, album.type, album.description].filter(Boolean).join(' · ')}</small>
      </span>
      <Icon name="right" />
    </button>
  {:else}
    <p class="empty">No results. Try a shorter search or enter the release manually.</p>
  {/each}
{/if}

<style>
  form, .below { display: flex; align-items: center; gap: 10px; }
  .below { justify-content: space-between; margin-block: 14px; color: var(--muted); font-size: 13px; flex-wrap: wrap; }
  .below button { color: var(--ink); }
  .below a { text-decoration: underline; }
  .result { width: 100%; border-top: var(--rule); padding: 10px 0; display: grid;
    grid-template-columns: 68px minmax(0, 1fr) 24px; align-items: center; text-align: left; gap: var(--s4); }
  .result:hover strong { text-decoration: underline; }
  .result > span { display: grid; overflow-wrap: anywhere; }
  .result small { color: var(--muted); }
</style>
