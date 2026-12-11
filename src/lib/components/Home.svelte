<script lang="ts">
  import { summary, euro, displayDate, type Release } from '../music/release.ts';
  import { browse } from '../music/browse.ts';
  import Artwork from './Artwork.svelte';
  import ReleaseGrid from './ReleaseGrid.svelte';
  import MetricArt from './MetricArt.svelte';
  import Icon from './Icon.svelte';

  let { records, open }: { records: Release[]; open: (r: Release) => void } = $props();
  const stats = $derived(summary(records));
  const metrics = $derived([
    ['Owned releases', stats.owned.length],
    ['Unique artists', stats.artists],
    ['Est. value', stats.total === null ? '—' : euro.format(stats.total)],
    ['Wishlist', stats.wishlist.length]
  ]);
  let shuffled = $state<string[]>([]);
  const picks = $derived.by(() => {
    const byId = new Map(stats.owned.map(r => [r.id, r]));
    const pinned = shuffled.flatMap(id => byId.get(id) ?? []);
    const seen = new Set(pinned.map(r => r.artist));
    const remaining = stats.owned.filter(r => !shuffled.includes(r.id));
    const diverse: Release[] = [];
    for (const release of remaining) {
      if (seen.has(release.artist)) continue;
      diverse.push(release);
      seen.add(release.artist);
      if (diverse.length === 6) break;
    }
    return [...pinned, ...diverse, ...remaining.filter(r => !diverse.includes(r))].slice(0, 6);
  });
  const recently = $derived(browse(stats.owned.filter(r => r.acquired), '', {}, 'acquired', true).slice(0, 4));
  const wishes = $derived(browse(stats.wishlist, '', {}, 'priority', false).slice(0, 6));
  const decades = $derived.by(() => {
    const count = new Map<number, number>();
    for (const { year } of stats.owned) {
      if (!year) continue;
      const decade = Math.floor(year / 10) * 10;
      count.set(decade, (count.get(decade) ?? 0) + 1);
    }
    return [...count.entries()].sort(([a],[b]) => a - b);
  });

  function shuffle() {
    const ids = stats.owned.map(r => r.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    shuffled = ids.slice(0, 6);
  }
</script>

<h1 class="sr-only">Music Archive overview</h1>
<section class="metrics" aria-label="Archive summary">
  {#each metrics as metric, i}
    <div class="metric">
      <MetricArt index={i} />
      <div>
        <div class="eyebrow">{metric[0]}</div>
        <div class="amount" class:money={i === 2}>
          {metric[1]}
          {#if i === 2 && stats.valued < stats.owned.length}
            <span>{stats.valued === 0 ? 'Unvalued' : stats.valued + '/' + stats.owned.length + ' valued'}</span>
          {/if}
        </div>
      </div>
    </div>
  {/each}
</section>

<section>
  <div class="section-head">
    <h2>From the collection</h2>
    {#if stats.owned.length > 1}
      <button class="link shuffle" onclick={shuffle}><Icon name="shuffle" /> Shuffle</button>
    {/if}
    <a class="link push" href="/collection">View all <Icon name="right" /></a>
  </div>
  {#if picks.length}<ReleaseGrid records={picks} {open} />
  {:else}<p class="empty">Add your first owned release to start the collection.</p>{/if}
</section>

<div class="insights">
  <section>
    <div class="section-head"><h2>Recent acquisitions</h2></div>
    {#each recently as release (release.id)}
      <button class="acquired" onclick={() => open(release)}>
        <Artwork {release} size={100} />
        <span class="truncate"><strong class="truncate">{release.title}</strong>{release.artist}</span>
        {#if release.format}<span class="format">{release.format}</span>{/if}
        <time>{displayDate(release.acquired!)}</time>
      </button>
    {:else}
      <p class="empty">Releases with acquisition dates will appear here.</p>
    {/each}
  </section>
  <section>
    <div class="section-head"><h2>Collection by decade</h2><span class="eyebrow push">Releases</span></div>
    <div class="chart">
      {#each decades as [decade, count]}
        <a href={'/collection?decade=' + decade} class="bar">
          <span>{decade}s</span>
          <div class="track"><div style:width={count / Math.max(...decades.map(d => d[1])) * 100 + '%'}></div></div>
          <b>{count}</b>
        </a>
      {:else}
        <p class="empty">Add original release years to see a breakdown.</p>
      {/each}
    </div>
  </section>
</div>

<section>
  <div class="section-head"><h2>On the wishlist</h2>
    <a class="link push" href="/wishlist">View all <Icon name="right" /></a>
  </div>
  {#if wishes.length}<ReleaseGrid records={wishes} {open} />
  {:else}<p class="empty">Your wishlist is empty.</p>{/if}
</section>

<style>
  .metrics { display: grid; grid-template-columns: repeat(4,1fr); background: var(--surface);
    border: var(--rule); padding: 21px 0; }
  .metric { padding: 0 clamp(14px, 2.25vw, 36px); display: flex; align-items: center; gap: var(--s4); }
  .metric + .metric { border-left: var(--rule); }
  .amount { font-size: 32px; font-weight: 650; letter-spacing: -.05em; line-height: 1.05; margin-top: 5px; }
  .amount span { font-size: 13px; font-weight: 400; vertical-align: middle; letter-spacing: 0; color: var(--muted); }
  .money { font-size: clamp(20px, 2vw, 30px); overflow-wrap: anywhere; }
  section, .insights { margin-bottom: var(--section-space); }
  .insights { display: grid; grid-template-columns: 1.15fr 1fr; gap: clamp(24px, 4vw, 68px); }
  .insights section { min-width: 0; margin: 0; }
  .shuffle { color: var(--muted); padding-left: 14px; border-left: var(--rule); }
  .insights .section-head { margin: 0; }
  .acquired { width: 100%; display: grid; grid-template-columns: 54px 1fr auto auto; gap: var(--s4);
    align-items: center; padding: 12px 0; text-align: left; color: var(--muted); border-bottom: var(--rule); }
  .acquired strong { display: block; color: var(--ink); margin-bottom: 3px; }
  .acquired:hover strong { text-decoration: underline; }
  time { font: 12px var(--mono); grid-column: 4; }
  .chart { display: grid; gap: 12px; margin-top: 16px; }
  .bar { display: grid; grid-template-columns: 51px 1fr 30px; gap: var(--s3); font: 13px var(--mono); align-items: center; }
  .bar:hover span { text-decoration: underline; }
  .bar b { text-align: right; }
  .track { height: 12px; background: var(--recess); }
  .track div { height: 100%; background: var(--accent); }
  .bar:hover .track div { background: var(--ink); }
  @media(max-width: 880px) {
    .metric { gap: 9px; }
    .insights { grid-template-columns: 1fr 1fr; }
    .acquired { gap: 8px; grid-template-columns: 40px 1fr auto auto; }
    .acquired .format { display: none; }
  }
  @media(max-width: 740px) { .insights { grid-template-columns: 1fr; } }
  @media(max-width: 620px) {
    .metrics { grid-template-columns: 1fr 1fr; padding: 0; }
    .metric { padding: 14px; }
    .metric:nth-child(3) { border-left: 0; }
    .metric:nth-child(n+3) { border-top: var(--rule); }
    .amount { font-size: 24px; }
    .money { font-size: 19px; }
    .shuffle { padding: 0; border: 0; }
  }
</style>
