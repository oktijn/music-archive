<script lang="ts">
  import { tick } from 'svelte';
  import { searchFor } from '../../music/text.ts';
  import type { Release } from '../../music/release.ts';

  let { pool, guess = $bindable(null) }: { pool: Release[]; guess: Release | null } = $props();
  let query = $state('');
  let opened = $state(false);
  let cursor = $state(-1);
  let list = $state<HTMLDivElement>();
  const showing = $derived(opened && !guess && Boolean(query.trim()));
  const results = $derived(query.trim() && !guess ? pool.filter(searchFor(query)) : []);
  const name = (row: Release) => [row.title,row.artist,row.year].filter(Boolean).join(' · ');
  const duplicates = $derived.by(() => {
    const names = new Set<string>(), repeated = new Set<string>();
    for (const album of pool) {
      if (names.has(name(album))) repeated.add(name(album));
      names.add(name(album));
    }
    return repeated;
  });
  const label = (r: Release) => name(r) + (duplicates.has(name(r)) ? ' · ' + r.id : '');

  function choose(album: Release) {
    guess = album;
    query = label(album);
    opened = false;
  }
  async function keydown(event: KeyboardEvent) {
    if (event.key === 'Escape') { opened = false; return; }
    if (event.key === 'Enter' && opened && results[cursor]) {
      event.preventDefault();
      choose(results[cursor]);
    }
    if (!['ArrowDown','ArrowUp'].includes(event.key) || !results.length) return;
    event.preventDefault();
    opened = true;
    const count = results.length;
    cursor = event.key === 'ArrowDown' ? (cursor+1)%count : cursor <= 0 ? count-1 : cursor-1;
    await tick();
    list?.children[cursor]?.scrollIntoView({block:'nearest'});
  }
</script>

<div class="picker">
  <input role="combobox" aria-label="Select an album" autocomplete="off" placeholder="Search title or artist…"
    aria-autocomplete="list" aria-expanded={showing} aria-controls="albums"
    aria-activedescendant={showing && cursor >= 0 ? 'album-' + cursor : undefined}
    bind:value={query} oninput={() => {guess = null; cursor = -1; opened = true}}
    onfocus={() => { if (!guess) opened = true; }} onclick={() => opened = true}
    onblur={() => opened = false} onkeydown={keydown} />
  {#if showing}
    <div role="listbox" id="albums" aria-label="Albums" bind:this={list}>
      {#each results as row,i (row.id)}
        <button type="button" role="option" tabindex="-1" aria-selected={guess?.id === row.id}
          class:current={cursor === i} id={'album-' + i}
          onmousedown={e => e.preventDefault()} onclick={() => choose(row)}>{label(row)}</button>
      {:else}<p>No matching album</p>{/each}
    </div>
  {/if}
</div>

<style>
  .picker {position:relative;min-width:0;flex:1}
  #albums {position:absolute;z-index:8;top:calc(100% + 4px);left:0;width:100%;max-height:min(230px,40vh);
    overflow:auto;overscroll-behavior:contain;background:#151917;border:1px solid #676457;box-shadow:0 6px 16px #000b}
  button,p {display:block;width:100%;padding:10px;text-align:left;border-bottom:var(--rule);font-size:14px}
  button:hover,.current {color:var(--amber);background:#383931}
</style>
