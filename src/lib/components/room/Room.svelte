<script lang="ts">
  import { untrack } from 'svelte';
  import type { Release } from '../../music/release.ts';
  import { decoration } from '../../room/catalogue.ts';
  import type { RoomConfig, Position } from '../../room/configuration.ts';
  import Home from '../Home.svelte';
  import Browser from '../Browser.svelte';
  import Scenery from './Scenery.svelte';

  let { section, records, open, refresh, config, toggle, busy }: {
    config:RoomConfig; toggle:()=>void; busy:boolean;
    section:string; records:Release[]; open:(row:Release)=>void; refresh:()=>Promise<void>
  } = $props();

  const index = $derived(['home','collection','wishlist'].indexOf(section));
  const owned = $derived(records.filter(r => !r.deletedAt && r.status === 'Owned'));
  const wishes = $derived(records.filter(r => !r.deletedAt && r.status === 'Wishlist'));
  function span(slot: Position) {
    const sizes = [slot.upper, slot.lower].map(p => decoration(p?.id)).map(d => d ? d.scale*d.ratio : 0);
    return Math.max(.43, ...sizes);
  }
  // Arm the camera only on a route change. Resizing and editing furniture are instantaneous.
  let previous = untrack(() => index);
  let panning = $state(false);
  $effect.pre(() => {
    if (previous === index) return;
    previous = index;
    panning = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  });

  let visited = $state(false);
  $effect(() => { if (!index) visited = true; });
</script>

<div class="room" style:--offset={'var(--at-' + index + ')'}
  style:--span-one={span(config.positions[1])} style:--span-two={span(config.positions[2])}>
  <div class="world" class:panning ontransitionend={e => { if (e.target === e.currentTarget) panning = false; }}>
    <div class="wall"></div>
    <Scenery {config} {records} {index} {toggle} {busy} />
    {#each ['Home','Collection','Wishlist'] as title,i}
      <div class="station" class:here={index === i} class:decorated={config.positions[i+1].upper || (!i && config.positions[0].upper)}
        style:--place={'var(--at-' + i + ')'} inert={index !== i}>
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
  .room {--toe:18px;--station:min(80vw,1250px);--breathing:clamp(24px,4.5vh,66px);
    --peek:min(10vw,calc((100vw - var(--station)) / 2 - 30px));--unit:min(24vw,380px);
    --between:calc(100vw - 2*var(--peek));
    --at-0:0px;--at-1:calc(var(--between) + var(--unit)*var(--span-one));
    --at-2:calc(var(--at-1) + var(--between) + var(--unit)*var(--span-two));
    --gap-0:calc((var(--station) - var(--between))/2);
    --gap-1:calc(var(--station) - var(--gap-0));
    --gap-2:calc(var(--gap-1) + var(--at-1));--gap-3:calc(var(--gap-1) + var(--at-2));
    overflow:clip;isolation:isolate;position:relative;padding-top:var(--breathing);padding-bottom:var(--toe)}
  .room:before {content:'';position:absolute;inset:auto 0 0;height:56px;
    background:linear-gradient(#151411bd,transparent 70%);box-shadow:0 -4px 0 #22221f,0 -8px 18px #13131177}
  .world {position:relative;width:var(--station);margin-inline:auto;
    transform:translate3d(calc(-1 * var(--offset)),0,0)}
  .panning {transition:transform .88s cubic-bezier(.36,.07,.17,1)}
  .wall {position:absolute;z-index:-1;top:calc(-1 * var(--breathing));left:-100vw;
    right:calc(-1 * var(--at-2) - 100vw);bottom:calc(56px - var(--toe));
    background:var(--wall);box-shadow:inset 0 -28px 55px -30px #13100850,inset 0 -5px 5px -5px #0009}
  .station {--cabinet:70%;position:absolute;top:0;left:0;transform:translateX(var(--place));
    display:flex;flex-direction:column;width:100%;min-height:calc(100svh - var(--rail) - var(--base) - var(--breathing) - var(--toe))}
  .station.here {position:relative}
  .station:before {content:'';position:absolute;z-index:-1;bottom:-16px;left:-5%;width:calc(var(--cabinet) + 10%);height:44px;
    background:radial-gradient(ellipse,#080704cb 10%,#08070680 40%,transparent 71%)}
  .station:has(:global(.rack)) {--cabinet:100%}
  @media(max-width:980px) {.room{--station:87vw}}
  @media(max-width:780px) {
    .room {--station:max(88vw,min(94vw,346px));--peek:calc((100vw - var(--station))/2 - 2px);
      --unit:min(29vw,190px);--breathing:16px}
    .decorated {padding-top:84px}
    .panning {transition-duration:.48s}
    .station {--cabinet:100%}
  }
</style>
