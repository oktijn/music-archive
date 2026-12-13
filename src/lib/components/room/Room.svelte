<script lang="ts">
  import type { Release } from '../../music/release.ts';
  import Home from '../Home.svelte';
  import Browser from '../Browser.svelte';
  import Scenery from './Scenery.svelte';

  let { section, records, open, refresh }: {
    section:string; records:Release[]; open:(row:Release)=>void; refresh:()=>Promise<void>
  } = $props();

  const index = $derived(['home','collection','wishlist'].indexOf(section));
  const owned = $derived(records.filter(r => !r.deletedAt && r.status === 'Owned'));
  const wishes = $derived(records.filter(r => !r.deletedAt && r.status === 'Wishlist'));
  let visited = $state(false);
  $effect(() => { if (!index) visited = true; });
</script>

<div class="room" style:--stop={index}>
  <div class="world">
    <div class="wall"></div>
    <Scenery />
    {#each ['Home','Collection','Wishlist'] as title,i}
      <div class="station" class:here={index === i} style:--place={i} inert={index !== i}>
        {#if !i}
          {#if !index || visited}<Home {records} {refresh} awake={!index} />{/if}
        {:else}
          <Browser {title} records={i === 1 ? owned : wishes} {open} />
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .room {--station:min(82vw,1250px);--aisle:max(38vw,calc(100vw - var(--station) + 200px));
    --step:calc(var(--station) + var(--aisle));--breathing:clamp(24px,4.5vh,66px);
    overflow:clip;isolation:isolate;position:relative;padding-top:var(--breathing);padding-bottom:18px}
  .room:before {content:'';position:absolute;inset:auto 0 0;height:56px;
    background:linear-gradient(#151411bd,transparent 70%);box-shadow:0 -4px 0 #22221f,0 -8px 18px #13131177}
  .world {position:relative;width:var(--station);margin-inline:auto;
    transform:translate3d(calc(-1 * var(--stop) * var(--step)),0,0);
    transition:transform .88s cubic-bezier(.36,.07,.17,1)}
  .wall {position:absolute;z-index:-1;top:calc(-1 * var(--breathing));left:calc(-1 * var(--aisle));
    right:calc(-2 * var(--step) - var(--aisle));bottom:38px;
    background:radial-gradient(ellipse at 48% 12%,#f0e2bd24,transparent 59%,#06090a60)
      center top/var(--step) 100% repeat-x,var(--wall);box-shadow:inset 0 -28px 42px #11140f70}
  .station {--cabinet:70%;position:absolute;top:0;left:0;transform:translateX(calc(var(--place) * var(--step)));
    display:flex;flex-direction:column;width:100%;min-height:calc(100svh - var(--rail) - var(--base) - var(--breathing) - 18px)}
  .station.here {position:relative}
  .station:before {content:'';position:absolute;z-index:-1;bottom:-16px;left:-5%;width:calc(var(--cabinet) + 10%);height:44px;
    background:radial-gradient(ellipse,#080704cb 10%,#08070680 40%,transparent 71%)}
  .station:has(:global(.rack)) {--cabinet:100%}
  @media(max-width:980px) {.room{--station:87vw}}
  @media(max-width:780px) {
    .room {--station:96vw;--aisle:24vw;--breathing:18px}
    .world {transition-duration:.48s}
    .station {--cabinet:100%}
  }
</style>
