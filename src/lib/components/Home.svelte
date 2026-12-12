<script lang="ts">
  import { summary, displayDate, type Release } from '../music/release.ts';
  import Package from './Package.svelte';
  import Digits from './display/Digits.svelte';
  import ArchiveScope from './display/ArchiveScope.svelte';

  let { records, open }: { records: Release[]; open: (r: Release) => void } = $props();
  const stats = $derived(summary(records));
  const recent = $derived(stats.owned.filter(r => r.acquired)
    .sort((a,b) => b.acquired!.localeCompare(a.acquired!)).slice(0, 6));
  const meters = $derived([
    ['Owned releases', String(stats.owned.length)], ['Unique artists', String(stats.artists)],
    ['Est. value · EUR', stats.total === null ? '---' : stats.total.toFixed(2)],
    ['Wishlist', String(stats.wishlist.length)]
  ]);
</script>

<h1 class="sr-only">Music Archive</h1>
<div class="console">
  <section class="meters" aria-label="Archive summary">
    {#each meters as [label, value], i}
      <div class="meter">
        <h2 class="eyebrow">{label}</h2>
        <div class="amount">
          <Digits {value} />
          {#if i === 2 && stats.valued < stats.owned.length}
            <small>{stats.valued ? stats.valued + '/' + stats.owned.length + ' valued' : 'Unvalued'}</small>
          {/if}
        </div>
      </div>
    {/each}
  </section>
  <div class="overview">
    <ArchiveScope records={stats.active} />
    <section class="recent">
      <h2 class="eyebrow">Recent acquisitions</h2>
      <div class="rack">
        {#each recent as release (release.id)}
          <button onclick={() => open(release)}>
            <div class="bay"><div><Package {release} /></div></div>
            <div class="caption">
              <strong class="truncate">{release.title}</strong>
              <span class="truncate">{release.artist}</span>
              <time>{displayDate(release.acquired!)}</time>
            </div>
          </button>
        {:else}
          <p class="empty">Add acquisition dates to display releases here.</p>
        {/each}
      </div>
    </section>
  </div>
</div>

<style>
  .console { padding: var(--inset); --scope-height: clamp(452px, 54vh, 590px); }
  .meters { background:var(--glass); display:grid; grid-template-columns:repeat(4,minmax(0,1fr));
    box-shadow:var(--bezel); border-radius:5px; border: 4px solid #161715; }
  .meter { padding:18px clamp(15px,2.2vw,32px); position:relative; }
  .meter + .meter::before { content:''; position:absolute; width:1px; background:#fff2; left:0; inset-block:17px; }
  .meter h2 { font-size:11px; color:#d5c9b2; letter-spacing:.16em; }
  .amount { display:flex; gap:9px; flex-wrap:wrap; align-items:flex-end; margin-top:10px; }
  small { font:11px var(--mono); color:#b6a78e; }
  .overview { margin-top:var(--gap); display:grid; grid-template-columns: minmax(0,1fr) clamp(280px,25%,344px); gap:var(--gap); }
  .recent h2 { display:flex; align-items:center; gap:15px; height:38px; margin-bottom:13px; }
  .recent h2::after { content:''; flex:1; height:8px;
    background:repeating-linear-gradient(90deg, #121312 0 3px,#515250 3px 4px,transparent 4px 8px); }
  .rack { height:var(--scope-height); display:grid; grid-auto-rows:50%; overflow-y:auto; border:5px solid #161715;
    box-shadow:var(--bezel); background:#151613; border-radius:5px; scrollbar-width:thin; }
  .rack button { display:flex; flex-direction:column; width:100%; min-width:0; }
  .bay { width:100%; flex:1; min-height:0; display:grid; place-items:end center;
    background:linear-gradient(#0b090788,#16110b50), var(--wood); box-shadow:inset 0 6px 16px #000b,inset 0 0 4px #000;
    border-bottom:6px solid #5b4939; }
  button:nth-child(2n) .bay { background-position: center, center bottom; }
  .bay > div { width: calc((var(--scope-height) * .5 - 86px) * 1.12); margin-bottom:4px; }
  .caption { flex:none; height:58px; width:100%; text-align:left; display:grid;
    grid-template-columns:minmax(0,1fr) auto; align-content:center; padding:0 12px; column-gap:6px;
    background:linear-gradient(#2b2c29, #1d1e1c); box-shadow:inset 0 1px #fff2, inset 0 -2px 2px #000; }
  .caption strong { grid-column:1/-1; font-size:15px; }
  .caption span { font-size:13px; color:var(--muted); }
  .caption time { font:11px/1.6 var(--mono); color:#c2b9a6; }
  .rack button:hover strong { color:var(--amber); }
  .rack button:focus-visible { outline-offset:-3px; }
  @media(max-width:940px) {
    .overview { grid-template-columns:1fr; }
    .rack { grid-auto-rows:100%; grid-template-columns:repeat(2,minmax(0,1fr)); height: calc(var(--scope-height) / 2); }
    .bay > div { width:min(80%, calc((var(--scope-height) * .5 - 86px) * 1.12)); }
    .bay { display:flex; justify-content:center; align-items:flex-end; }
  }
  @media(max-width:680px) {
    .meters { grid-template-columns:repeat(2,minmax(0,1fr)); }
    .meter { padding:12px; }
    .meter h2 { font-size:10px; letter-spacing:.08em; }
    .meter:nth-child(3)::before { display:none; }
    .meter:nth-child(n+3) { border-top:var(--rule); }
    .amount { gap:3px; }
    .amount small { font-size:10px; }
    .caption { grid-template-columns:1fr; height:70px; }
    .caption strong { font-size:13px; }
    .rack { height:224px; }
    .bay > div { width:min(94%, 145px); }
  }
</style>
