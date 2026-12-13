<script lang="ts">
  import { summary, type Release } from '../music/release.ts';
  import Digits from './display/Digits.svelte';
  import Scope from './display/Scope.svelte';
  import Game from './game/Game.svelte';
  import Listening from './Listening.svelte';
  import Completion from './Completion.svelte';

  let { records, refresh, awake }: { awake:boolean; records:Release[]; refresh:()=>Promise<void> } = $props();
  const stats = $derived(summary(records));
  const meters = $derived([
    ['Owned releases',String(stats.owned.length)],['Unique artists',String(stats.artists)],
    ['Est. value · EUR',stats.total === null ? '---' : stats.total.toFixed(2)],['Wishlist items',String(stats.wishlist.length)]
  ]);
</script>

<h1 class="sr-only">Music Archive</h1>
<div class="rack">
  <div class="amplifier">
    <section class="meters" aria-label="Archive summary">
      {#each meters as [label,value],i}
        <div class="meter">
          <h2 class="eyebrow">{label}</h2>
          <div class="amount">
            <Digits {value}/>
            {#if i === 2 && stats.valued < stats.owned.length}
              <small>{stats.valued ? stats.valued + '/' + stats.owned.length + ' valued' : 'Unvalued'}</small>
            {/if}
          </div>
        </div>
      {/each}
    </section>
    <Scope />
  </div>
  <Listening {awake} />
  <Game records={stats.active}/>
  <Completion {records} {refresh} />
</div>

<style>
  .rack {position:relative;width:min(100%,1250px);margin:0 auto 34px;padding-inline:clamp(12px,2.1vw,32px);border-radius:5px;
    background:var(--timber);box-shadow:var(--join),0 20px 36px #000b}
  .rack:before,.rack:after {content:'';position:absolute;top:100%;left:5%;width:10%;height:34px;
    background:linear-gradient(#000c,transparent 45%),linear-gradient(90deg,#111,#858583 15%,#d1cdc0 32%,#575654 70%,#181716);
    border-block:5px solid #1b1a1a;border-radius:0 0 6px 6px;box-shadow:0 4px 7px #000b}
  .rack:after {left:auto;right:5%}
  .amplifier,.rack :global(.instrument) {position:relative;padding:var(--inset);background:var(--silver);
    box-shadow:inset 0 2px 2px #fff9,inset 0 -3px 4px #09090885,0 1px 5px 2px #0e0b07bb}
  .amplifier:before,.amplifier:after {content:'';position:absolute;left:9px;top:10px;width:9px;height:9px;
    border-radius:50%;background:linear-gradient(125deg,#ddd 42%,#353534 43% 59%,#aaa 60%);
    box-shadow:0 1px 1px white,0 0 0 1px #34343388}
  .amplifier:after{left:auto;right:9px;transform:rotate(85deg)}
  .meters {background:var(--glass);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
    box-shadow:var(--bezel);border-radius:5px;border:5px solid #252423}
  .meter {padding:15px clamp(13px,2vw,30px);position:relative}
  .meter + .meter:before {content:'';position:absolute;width:1px;background:#fff2;left:0;inset-block:17px}
  .meter h2 {font-size:11px;color:#d5c9b2;letter-spacing:.14em}
  .amount {display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:8px}
  small {font:11px var(--mono);color:#c3b39d}
  .rack :global(.instrument) {background:var(--metal);border-top:12px solid #141210}
  .rack :global(.instrument header) {display:flex;align-items:center;justify-content:space-between;gap:12px;
    margin-bottom:18px;color:var(--gold);text-shadow:0 2px 1px #060706}
  .rack :global(.instrument header h2) {font:italic 600 23px Georgia,serif}
  .rack :global(.instrument header span) {font:12px var(--mono);color:var(--muted);text-align:right}
  @media(max-width:700px){
    .rack {padding-inline:7px}
    .amplifier:before,.amplifier:after{display:none}
    .meters {grid-template-columns:repeat(2,minmax(0,1fr))}
    .meter {padding:12px}
    .meter h2 {font-size:10px;letter-spacing:.08em}
    .meter:nth-child(3):before {display:none}
    .meter:nth-child(n+3){border-top:var(--rule)}
    .amount {gap:3px}
    small {font-size:10px}
  }
</style>
