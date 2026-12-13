<script lang="ts">
  import { untrack, tick } from 'svelte';
  import type { Release } from '../../music/release.ts';
  import { decoration } from '../../room/catalogue.ts';
  import type { RoomConfig, Position } from '../../room/configuration.ts';
  import Home from '../Home.svelte';
  import Browser from '../Browser.svelte';
  import Scenery from './Scenery.svelte';

  import type {Travel} from './travel.svelte.ts';
  let { section, username, travel, records, open, refresh, config, toggle, busy }: {
    config:RoomConfig; toggle:()=>void; busy:boolean;
    section:string; username:string;travel:Travel;records:Release[]; open:(row:Release)=>void; refresh:()=>Promise<void>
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
  let room:HTMLDivElement;
  let settle:Animation | undefined;
  let generation = 0;
  async function alignFloor(animate:boolean) {
    const scroll = room.parentElement!;
    const bottom = room.getBoundingClientRect().bottom;
    const distance = Math.max(0,bottom - scroll.getBoundingClientRect().bottom);
    const id = ++generation;
    await tick();
    if (generation !== id || !room?.isConnected) return;
    settle?.cancel();
    // Preserve the visible amount of floor. A shorter destination may have less scroll room.
    scroll.scrollTop = Math.max(0,scroll.scrollHeight-scroll.clientHeight-distance);
    const delta = Math.min(scroll.clientHeight*.65,bottom-room.getBoundingClientRect().bottom);
    if (animate && delta > 1) {
      settle = room.animate([{transform:'translateY('+delta+'px)'},{transform:'none'}],
        {duration:560,easing:'cubic-bezier(.36,.07,.17,1)'});
    }
  }
  $effect.pre(() => {
    if (previous === index) return;
    previous = index;
    panning = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (room) alignFloor(panning);
  });

  let visited = $state(false);
  $effect(() => { if (!index) visited = true; });
</script>

<div class="room" bind:this={room} style:--offset={'var(--at-' + index + ')'}
  style:--span-one={span(config.positions[1])} style:--span-two={span(config.positions[2])}>
  <div class="floor"><div class="boards" class:panning></div></div>
  <div class="world" class:panning ontransitionend={e => { if (e.target === e.currentTarget) panning = false; }}>
    <div class="wall"><div class="plinth"></div></div>
    <Scenery {config} {records} {index} {toggle} {busy} />
    {#each ['Home','Collection','Wishlist'] as title,i}
      <div class="station" class:here={index === i}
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
  .room {--toe:18px;--station:min(78vw,1250px);--breathing:clamp(24px,4.5vh,66px);
    --peek:min(13vw,calc((100vw - var(--station)) / 2 - 24px));--unit:min(29vw,460px);
    --contact:clamp(42px,5vw,78px);--landing:calc(var(--toe) + var(--base));
    --pan:translate3d(calc(-1 * var(--offset)),0,0);
    --between:calc(100vw - 2*var(--peek));
    --at-0:0px;--at-1:calc(var(--between) + var(--unit)*var(--span-one));
    --at-2:calc(var(--at-1) + var(--between) + var(--unit)*var(--span-two));
    --gap-0:calc((var(--station) - var(--between))/2);
    --gap-1:calc(var(--station) - var(--gap-0));
    --gap-2:calc(var(--gap-1) + var(--at-1));--gap-3:calc(var(--gap-1) + var(--at-2));
    overflow:clip;isolation:isolate;position:relative;padding-top:var(--breathing);padding-bottom:var(--landing)}
  .floor {position:absolute;inset:auto -50% 0;height:calc(var(--base) + 280px);overflow:clip;
    transform-origin:bottom;transform:perspective(460px) rotateX(38deg)}
  .boards {position:absolute;inset:0 calc(-1 * var(--at-2)) 0 0;transform:var(--pan);
    background:linear-gradient(transparent 65%,#130e091a),var(--floor)}
  .room:after {content:'';position:absolute;inset:auto 0 0;height:24px;
    background:linear-gradient(transparent,#120c0717);pointer-events:none}
  .world {position:relative;width:var(--station);margin-inline:auto;
    transform:var(--pan)}
  .panning {transition:transform .88s cubic-bezier(.36,.07,.17,1)}
  .wall {position:absolute;z-index:-1;top:calc(-100cqh - var(--breathing));left:-100vw;
    right:calc(-1 * var(--at-2) - 100vw);bottom:var(--contact);
    background:var(--wall);background-position:center bottom;box-shadow:inset 0 -80px 80px -62px #30231238}
  .wall:before {content:'';position:absolute;inset:auto 0 0;height:1600px;opacity:var(--wear,.17);mask-image:linear-gradient(to top,#000 0 1300px,transparent 1600px);background:
    radial-gradient(ellipse 4% 1.8% at 64% calc(100% - 470px),#5f493e5c,transparent),
    radial-gradient(ellipse 6% 3% at 36% calc(100% - 620px),#57372544,transparent),
    url('/patina.webp') center bottom/100% 1600px no-repeat}
  .plinth {position:absolute;inset:auto 0 0;height:clamp(32px,3vw,53px);background:
    linear-gradient(#fff6,#ffffff10 5%,#0002 8%,#0003 10%,#ffffff12 13%,transparent 23%,#0001 82%,#0005 97%,#000a),var(--trim,#e2e0d9);
    box-shadow:0 -1px 2px #19171366,0 -6px 11px #241b111a,0 4px 6px #100d0a6b,0 13px 22px #140f0b52}
  .station {--cabinet:70%;position:absolute;bottom:0;left:0;transform:translateX(var(--place));
    display:flex;flex-direction:column;width:100%;min-height:max(calc(100cqh - var(--landing) - var(--breathing)),calc(var(--unit)*2.3))}
  .station.here {position:relative}
  .station:before {content:'';position:absolute;z-index:-1;bottom:-34px;left:-9%;width:calc(var(--cabinet) + 20%);height:89px;
    background:radial-gradient(ellipse,#0c0806ea 12%,#100c09a8 42%,transparent 72%);filter:blur(4px)}
  .station:has(:global(.rack)) {--cabinet:100%}
  @media(max-width:980px) {.room{--station:87vw}}
  @media(max-width:780px) {
     .room {--station:calc(100vw - clamp(64px,17vw,95px));--peek:calc((100vw - var(--station))/2 - 2px);
      --unit:min(29vw,190px);--breathing:16px}
    .panning {transition-duration:.48s}
    .station {--cabinet:100%}
  }
</style>
