<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { browse, choices, type Sort } from '../music/browse.ts';
  import { searchFor } from '../music/text.ts';
  import Lever from './Lever.svelte';
  import Shelves from './Shelves.svelte';
  import Icon from './Icon.svelte';

  let { records, title, open }: {
    records: Release[]; title: string; open: (r: Release) => void;
  } = $props();

  let sort = $state<Sort>('artist');
  let reverse = $state(false);
  let query = $state('');
  let genre = $state('');
  let style = $state('');
  let format = $state('');
  const available = $derived(choices(records, 'format'));
  const source = $derived(format || (available.includes('CD') ? 'CD' : available[0] ?? 'CD'));
  const shelves = $derived(browse(records, { query:'', genre, style, formats:[source] }, sort, reverse));
  const matches = $derived.by(() => {
    const queryText = query.trim();
    if (!queryText) return null;
    const search = searchFor(queryText);
    return new Set(shelves.filter(search).map(row => row.id));
  });
  const active = $derived(Boolean(genre || style || query));
</script>

<section class="browser">
  <div class="section-head">
    <h1>{title}</h1>
    <span class="counter" aria-live="polite">{matches ? matches.size + ' / ' : ''}{shelves.length} {shelves.length === 1 ? 'release' : 'releases'}</span>
    {#if active}
      <button class="link push" onclick={() => { genre = style = query = ''; }}>Clear filters</button>
    {/if}
  </div>
  <div class="controls">
    <label class="search">
      <Icon name="search" />
      <input type="search" aria-label="Search releases" placeholder="Artist or title" bind:value={query} />
    </label>
    {#each ['genres','styles'] as category}
      {@const isGenre = category === 'genres'}
      <select aria-label={isGenre ? 'Genre' : 'Style'} value={isGenre ? genre : style}
        onchange={e => { if (isGenre) genre = e.currentTarget.value; else style = e.currentTarget.value; }}>
        <option value="">{isGenre ? 'All genres' : 'All styles'}</option>
        {#each choices(records, isGenre ? 'genres' : 'styles') as choice}<option>{choice}</option>{/each}
      </select>
    {/each}
    <div class="group">
      <Lever options={['CD','Vinyl']} value={source} label="format" change={v => format = v} />
      {#if available.some(f => f !== 'Vinyl' && f !== 'CD')}
        <select aria-label="All formats" value={source} onchange={e => format = e.currentTarget.value}>
          {#each available as f}<option>{f}</option>{/each}
        </select>
      {/if}
    </div>
    <div class="group push">
      <select aria-label="Sort by" bind:value={sort}>
        <option value="artist">Artist</option><option value="title">Title</option><option value="year">Release year</option>
      </select>
      <button class="btn square" title={reverse ? 'Descending' : 'Ascending'}
        aria-label="Reverse sort direction" onclick={() => reverse = !reverse}>
        <Icon name={reverse ? 'down' : 'up'} />
      </button>
    </div>
  </div>
</section>
{#key source}
  <Shelves records={shelves} format={source} {open} {matches} />
{/key}

<style>
  .browser { padding: 18px var(--inset) 20px; background:var(--timber); box-shadow:var(--join); border-radius:4px;
    margin: 0 0 26px; }
  h1 { font:italic bold 25px Georgia,serif; color:var(--gold); text-shadow:0 2px 2px #100900 }
  .group { justify-content:center }
  .controls, .group { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .controls { margin-top: 13px; gap: 12px; }
  .controls > select { width: 15%; }
  .group select { width: auto; }
  .group { gap: 4px; }
  .search { flex: 1; min-width: 185px; }
  .counter { color: var(--amber); font: 14px var(--mono); }
  @media(max-width: 940px) {
    .controls { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
    .search { grid-column: 1/-1; }
    .controls > select { width: 100%; }
    .group { flex-wrap: wrap; }
    .group .btn { padding-inline: 8px; }
    .group select { max-width: 115px; }
  }
  @media(max-width: 460px) {
    .group { grid-column: 1/-1; margin: 0; flex-wrap: wrap; }
    .group select { flex: 1; }
    .group .square { flex: none; }
    .group select { max-width: none; }
  }
</style>
