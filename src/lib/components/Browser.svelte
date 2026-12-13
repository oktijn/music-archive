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
    <button class="latch" aria-pressed={grouped} onclick={() => grouped = !grouped}>
      <span><i class="lamp"></i>Group</span>
    </button>
    <div class="group push">
      <select aria-label="Sort by" bind:value={sort}>
        <option value="artist">Artist</option><option value="title">Title</option><option value="year">Release year</option>
        <option value="genres">Genre</option><option value="styles">Style</option>
      </select>
      <button class="btn square" title={reverse ? 'Descending' : 'Ascending'}
        aria-label="Reverse sort direction" onclick={() => reverse = !reverse}>
        <Icon name={reverse ? 'down' : 'up'} />
      </button>
    </div>
  </div>
</section>
<Shelves records={shelves} groupBy={grouped ? sort : undefined} {open} {matches} />

<style>
  .latch {background:#100f0e;box-shadow:0 1px 1px #fff5,inset 0 2px 3px #000;border-radius:4px;padding:4px}
  .latch span {display:flex;align-items:center;gap:6px;min-height:30px;padding:0 10px;
    font:bold 11px var(--sans);text-transform:uppercase;letter-spacing:.07em;color:#242321;
    background:var(--silver);border-radius:2px;box-shadow:inset 0 1px #fff9,0 4px #6b6864,0 5px 4px #0009;
    transform:translateY(-3px);transition:transform .12s,box-shadow .12s}
  .latch:is(:active,[aria-pressed=true]) span {transform:translateY(1px) scale(.96);
    box-shadow:inset 0 3px 4px #0008,0 1px #333}
  .browser { width:var(--cabinet);padding: 14px clamp(14px,1.35vw,22px) 16px; background:var(--timber); border-radius:4px;
    margin: 0 0 15px;box-shadow:var(--join),0 7px 9px #0008; }
  h1 { font:italic bold 25px Georgia,serif; color:var(--gold); text-shadow:0 2px 2px #100900 }
  .group { justify-content:center }
  .controls, .group { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .controls { margin-top: 13px; gap: 8px; }
  .controls > select { width: 15%; }
  .group select { width: auto; }
  .group { gap: 4px; }
  .search { flex: 1; min-width: 126px; }
  .counter { color: var(--amber); font: 14px var(--mono); }
  @media(min-width:781px) and (max-width:1220px), (max-width:760px) {
    .controls { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
    .search { grid-column: 1/-1; }
    .latch {justify-self:start}
    .group.push {flex-wrap:nowrap}
    .controls > select { width: 100%; }
    .group { flex-wrap: wrap; }
    .group .btn { padding-inline: 8px; }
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
