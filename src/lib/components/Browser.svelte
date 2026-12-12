<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { browse, choices, type Sort } from '../music/browse.ts';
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
  let formats = $state<string[]>([]);
  const available = $derived(choices(records, 'format'));
  const hits = $derived(browse(records, { query, genre, style, formats }, sort, reverse));
  const active = $derived(Boolean(formats.length || genre || style || query));
</script>

<section class="browser">
  <div class="section-head">
    <h1>{title}</h1>
    <span class="counter">{hits.length}{active ? ' / ' + records.length : ''} {hits.length === 1 ? 'release' : 'releases'}</span>
    {#if active}
      <button class="link push" onclick={() => { formats = []; genre = style = query = ''; }}>Clear filters</button>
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
      {#each available as format}
        <button class="btn" aria-pressed={formats.includes(format)}
          onclick={() => formats = formats.includes(format) ? formats.filter(v => v !== format) : [...formats, format]}>
          <i class="lamp"></i>{format}
        </button>
      {/each}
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
{#if hits.length}
  {#each available as format}
    {@const group = hits.filter(r => (r.format ?? 'Unknown') === format)}
    {#if group.length}<Shelves records={group} {format} {open} />{/if}
  {/each}
{:else}
  <p class="empty">{records.length ? 'No matching releases. Try removing a filter.' : 'No releases here yet.'}</p>
{/if}

<style>
  .browser { padding: var(--inset); border-bottom: 1px solid #070808; }
  .controls, .group { display: flex; flex-wrap: wrap; gap: 7px; align-items: center; }
  .controls { margin-top: 20px; gap: 12px; }
  .controls > select { width: 15%; }
  .group select { width: auto; }
  .group { gap: 4px; }
  .search { flex: 1; min-width: 185px; }
  .counter { color: var(--amber); font: 14px var(--mono); }
  @media(max-width: 940px) {
    .controls > select { width: 24%; }
    .controls { display: grid; grid-template-columns: repeat(2, minmax(0,1fr)); gap: 8px; }
    .search { grid-column: 1/-1; }
    .controls > select { width: 100%; }
    .group { flex-wrap: nowrap; }
    .group .btn { padding-inline: 8px; }
    .group select { max-width: 115px; }
  }
  @media(max-width: 460px) {
    .group { grid-column: 1/-1; margin: 0; flex-wrap: wrap; }
    .group > * { flex: 1; }
    .group .square { flex: none; }
    .group select { max-width: none; }
  }
</style>
