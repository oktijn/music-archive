<script lang="ts">
  import { untrack } from 'svelte';
  import { browse, fields, choices, type Criteria } from '../music/browse.ts';
  import { type Release, displayDate, euro, daysLeft } from '../music/release.ts';
  import Artwork from './Artwork.svelte';
  import Icon from './Icon.svelte';
  import ReleaseGrid from './ReleaseGrid.svelte';

  let { records, section, initial, decade, open }: {
    records: Release[];
    section: string;
    initial: string;
    decade: number;
    open: (r: Release) => void;
  } = $props();

  const trash = $derived(section === 'trash');
  const wish = $derived(section === 'wishlist');
  const all = $derived(section === 'search');
  const base = $derived(records.filter(r => trash ? r.deletedAt :
    !r.deletedAt && (all || (wish ? r.status === 'Wishlist' : r.status === 'Owned'))));
  const options = $derived(fields.filter(f => {
    if (all || trash) return true;
    if (f.key === 'status') return false;
    return wish ? !['rating', 'acquired', 'value'].includes(f.key) : f.key !== 'priority';
  }));

  let grid = $state(untrack(() => section !== 'trash'));
  let sort = $state<keyof Release>(untrack(() =>
    section === 'wishlist' ? 'priority' : section === 'trash' ? 'deletedAt' : 'artist'));
  let reverse = $state(untrack(() => section === 'trash'));
  let query = $state(untrack(() => initial));
  let filters = $state<Criteria>(untrack((): Criteria =>
    decade ? { year: String(decade), yearMax: String(decade + 9) } : {}));
  let expanded = $state(false);
  let limit = $state(48);
  const hits = $derived(browse(base, query, filters, sort, reverse));
  const active = $derived(options.filter(f => filters[f.key] || filters[f.key + 'Max']));

  function reset() {
    filters = {};
    query = '';
    limit = 48;
  }
</script>

<div class="section-head">
  <h1>{all ? 'Search archive' : section[0].toUpperCase() + section.slice(1)}</h1>
  <span class="eyebrow">{hits.length === base.length ? hits.length : hits.length + ' of ' + base.length} {hits.length === 1 ? 'release' : 'releases'}</span>
</div>

{#if trash}<p>Recover deleted releases for 30 days. Open a release to restore it or permanently delete it.</p>{/if}
<div class="toolbar">
  <label class="search">
    <Icon name="search" />
    <input type="search" aria-label="Search releases" placeholder="Search artist, title, label…" bind:value={query} />
  </label>
  <button class="btn" aria-expanded={expanded} onclick={() => expanded = !expanded}>
    <Icon name="filters" /> Filters{active.length ? ' (' + active.length + ')' : ''}
  </button>
  <div class="group push">
    <select aria-label="Sort by" bind:value={sort}>
      {#if trash}<option value="deletedAt">Deleted</option>{/if}
      {#each options as field}<option value={field.key}>{field.label}</option>{/each}
    </select>
    <button class="btn square" title={reverse ? 'Descending' : 'Ascending'}
      aria-label="Reverse sort direction" onclick={() => reverse = !reverse}>
      <Icon name={reverse ? 'down' : 'up'} />
    </button>
  </div>
  {#if !trash}
    <div class="group">
      <button class="btn square" aria-pressed={grid} aria-label="Grid view" onclick={() => grid = true}><Icon name="grid" /></button>
      <button class="btn square" aria-pressed={!grid} aria-label="List view" onclick={() => grid = false}><Icon name="list" /></button>
    </div>
  {/if}
</div>

{#if expanded}
  <div class="filters">
    {#each options as { key, kind, label, step }}
      {#if kind === 'choice'}
        <label>{label}
          <select bind:value={filters[key]}>
            <option value="">All</option>
            {#each key === 'priority' ? ['1', '2', '3'] : choices(base, key) as value}<option {value}>{value}</option>{/each}
            <option value="__missing">Unknown</option>
          </select>
        </label>
      {:else if kind === 'text'}
        <label>{label}<input placeholder="Contains…" bind:value={filters[key]} /></label>
      {:else}
        <div class="range" class:dates={kind === 'date'}>
          <span>{label}</span>
          <div class="pair">
            {#each ['','Max'] as suffix}
              <input aria-label={label + (suffix ? ' to' : ' from')} type={kind} step={step ?? 1}
                placeholder={suffix ? 'Max' : 'Min'} value={filters[key + suffix] || ''}
                oninput={event => filters[key + suffix] = event.currentTarget.value} />
            {/each}
          </div>
        </div>
      {/if}
    {/each}
  </div>
{/if}

{#if active.length || query}
  <div class="criteria">
    {#each active as { key, label, kind }}
      <button class="chip" onclick={() => { delete filters[key]; delete filters[key + 'Max']; }}>
        {label} {filters[key] === '__missing' ? 'unknown' : filters[key] || '…'}
        {#if kind === 'number' || kind === 'date'} – {filters[key + 'Max'] || '…'}{/if}
        <Icon name="close" size={13} />
      </button>
    {/each}
    <button class="link" onclick={reset}>Reset all</button>
  </div>
{/if}

<div class="results">
  {#if !hits.length}
    <p class="empty">{base.length ? 'No matching releases. Try removing a filter.' : trash ? 'Trash is empty.' : 'No releases here yet.'}</p>
  {:else if grid}
    <ReleaseGrid records={hits.slice(0, limit)} {open} />
  {:else}
    <div class="row heading eyebrow">
      <span></span><span>Release / Artist</span><span>Format</span>
      <span>{trash ? 'Deleted' : 'Year'}</span>
      <span>{trash ? 'Recovery' : all ? 'Status' : wish ? 'Priority' : 'Rating'}</span>
      <span>{trash ? 'Status' : wish ? 'Label' : 'Value'}</span>
    </div>
    {#each hits.slice(0, limit) as release (release.id)}
      <button class="row item" onclick={() => open(release)}>
        <Artwork {release} size={100} />
        <span class="truncate"><strong class="truncate">{release.title || 'Untitled'}</strong>{release.artist || 'Unknown artist'}</span>
        <span>{release.format ?? '—'}</span>
        <span>{trash ? displayDate(release.deletedAt!) : release.year ?? '—'}</span>
        <span>{trash ? daysLeft(release.deletedAt!) + ' days' : all ? release.status
          : wish ? release.priority ?? '—' : release.rating ? '★ ' + release.rating : '—'}</span>
        <span class="truncate">{trash ? release.status : wish ? release.labels.join(', ') || '—'
          : release.value === null ? '—' : euro.format(release.value)}</span>
      </button>
    {/each}
  {/if}
</div>
{#if hits.length > limit}
  <button class="btn more" onclick={() => limit += 48}>Show more ({hits.length - limit} left)</button>
{/if}

<style>
  .toolbar, .criteria { display: flex; flex-wrap: wrap; gap: var(--s2); align-items: center; }
  .toolbar { margin: 20px 0 12px; }
  .group { display: flex; }
  .group > * + * { margin-left: -1px; }
  .group select { width: auto; }
  .search { width: min(360px, 40%); }
  .filters { border: var(--rule); padding: var(--s4); display: grid;
    grid-template-columns: repeat(auto-fit, minmax(176px, 1fr)); gap: var(--s4); background: var(--surface); }
  .range { font-weight: 600; font-size: 13px; }
  .dates { grid-column: span 2; }
  .pair { display: flex; gap: 5px; margin-top: 6px; }
  .criteria { margin-top: 12px; }
  .chip { font-size: 13px; background: var(--recess); padding: 5px 8px; display: flex; align-items: center; gap: 6px; }
  .results { margin: 24px 0; }
  .row { display: grid; grid-template-columns: 42px minmax(0, 3fr) repeat(4, minmax(0,1fr));
    gap: var(--s4); align-items: center; border-bottom: var(--rule); padding: 7px; width: 100%; text-align: left; }
  .item { font-size: 13px; color: var(--muted); }
  .item:hover { background: var(--recess); }
  .item strong { display: block; font-size: 14px; color: var(--ink); }
  .more { margin: 0 auto; display: flex; }
  @media(max-width: 760px) {
    .row { grid-template-columns: 38px minmax(0,1fr) 70px 74px; gap: 7px; padding: 8px 0; }
    .row > :is(:nth-child(3), :nth-child(6)) { display: none; }
    .toolbar { display: grid; grid-template-columns: 1fr auto; }
    .search { width: 100%; min-width: 0; }
    .group.push { margin-left: 0; }
    .group:last-child { justify-self: end; }
    .filters { grid-template-columns: 1fr 1fr; }
  }
  @media(max-width: 480px) {
    .filters { grid-template-columns: minmax(0,1fr); }
    .dates { grid-column: auto; }
    .row { grid-template-columns: 34px minmax(0,1fr) 58px 63px; }
  }
</style>
