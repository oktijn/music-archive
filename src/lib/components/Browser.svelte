<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { browse, choices, type Sort } from '../music/browse.ts';
  import { searchFor } from '../music/text.ts';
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
  let grouped = $state(false);
  const shelves = $derived(browse(records, { query:'', genre, style, formats:[] }, sort, reverse));
  const matches = $derived.by(() => {
    const queryText = query.trim();
    if (!queryText) return null;
    const search = searchFor(queryText);
    return new Set(shelves.filter(search).map(row => row.id));
  });
  const active = $derived(Boolean(genre || style || query));
</script>

{#snippet controls()}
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
    <button class="hardware latch" aria-pressed={grouped} onclick={() => grouped = !grouped}>
      <span><i class="lamp"></i>Group</span>
    </button>
    <div class="group push">
      <select aria-label="Sort by" bind:value={sort}>
        <option value="artist">Artist</option><option value="title">Title</option><option value="year">Release year</option>
        <option value="genres">Genre</option><option value="styles">Style</option>
      </select>
      <button class="hardware square" title={reverse ? 'Descending' : 'Ascending'}
        aria-label="Reverse sort direction" onclick={() => reverse = !reverse}>
        <span><Icon name={reverse ? 'down' : 'up'} /></span>
      </button>
    </div>
  </div>
</section>
{/snippet}
<Shelves {controls} records={shelves} {reverse} groupBy={grouped ? sort : undefined} {open} {matches} />

<style>
  .square span {padding:0 5px}
  .browser { width:100%;padding:16px clamp(6px,1vw,18px) 20px; background:var(--timber);
    box-shadow:inset 0 3px 4px #0e090790,var(--join);margin-bottom:var(--edge) }
  h1 { font:italic bold 25px Georgia,serif; color:var(--gold); text-shadow:0 2px 2px #100900 }
  .group { justify-content:center }
  .controls, .group { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .controls { margin-top: 13px; gap: 8px; }
  .controls > select {width:clamp(112px,19%,158px)}
  .group select { width: auto; }
  .group { gap: 4px; }
  .search { flex: 1; min-width: 126px; }
  .counter { color: var(--amber); font: 14px var(--mono); }
  @media(min-width:781px) and (max-width:1500px){
    .controls{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
    .search{grid-column:span 2}
    .group{grid-column:span 3}
    .controls>select{width:100%}
    .latch{justify-self:start}
  }
  @media(min-width:781px) and (max-width:980px), (max-width:780px) {
    .controls { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
    .search { grid-column: 1/-1; }
    .latch {justify-self:start}
    .group.push {flex-wrap:nowrap}
    .controls > select { width: 100%; }
    .group { flex-wrap: wrap; }
    .group select { max-width: 115px; }
  }
  @media(max-width: 460px) {
    .section-head {gap:8px}
    .counter {font-size:12px}
    .group {margin:0}
    .group select { flex: 1; }
    .group .square { flex: none; }
    .group select { max-width: none; }
  }
</style>
