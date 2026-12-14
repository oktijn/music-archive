<script lang="ts">
  import {camera} from './camera.ts';
  import {baseboards,defaultTrim} from '../../room/modules.ts';
  import { onMount } from 'svelte';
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
  const trim=$derived(config.trim??defaultTrim(config.wall));
  let room:HTMLDivElement,world:HTMLDivElement;
  let controller=$state.raw<ReturnType<typeof camera>>();
  const move=(i:number)=>travel.move(i,username);
  onMount(()=>{
    controller=camera(room,world,move,()=>travel.learned());
    return ()=>controller?.destroy();
  });
  $effect(()=>controller?.update(index,config.positions.map(span)));
</script>

<div class="room" bind:this={room}>
  <div class="world" bind:this={world}>
    <div class="floor"></div>
    <div class="wall">
      {#if trim!=='none'}
        <div class="plinth" class:ornate={trim==='moulding'} style:height={baseboards[trim][1]+'px'} style:--paint={baseboards[trim][2]}></div>
      {/if}
    </div>
    <Scenery {config} {records} {index} {toggle} {busy}/>
    {#each ['Home','Collection','Wishlist'] as title,i}
      <div class="station" data-station={i} style:left={'var(--at-'+i+')'}>
        <div inert={index!==i}>
          {#if !i}<Home {records} {refresh} awake={index===0}/>
          {:else}<Browser {title} records={i===1?owned:wishes} {open}/>{/if}
        </div>
        {#if index===-1}
          <button data-view={i} aria-label={'Enter '+title} onclick={()=>move(i)}></button>
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .room {--toe:18px;--station:min(70cqw,1090px);--breathing:clamp(54px,8vh,118px);
    --contact:clamp(42px,5vw,78px);--landing:calc(var(--toe) + var(--base));
    min-height:100cqh;display:grid;align-content:end;touch-action:pan-y pinch-zoom;
    overflow:clip;isolation:isolate;position:relative;padding-top:var(--breathing);padding-bottom:var(--landing)}
  .room:global(.dragging) {cursor:grabbing;user-select:none}
  .world {position:relative;width:var(--station);margin-inline:auto;display:grid;
    transform-origin:center calc(100% + var(--landing));isolation:isolate}
  .wall,.floor {position:absolute;z-index:-1;left:-200vw;right:calc(-1 * var(--at-2) - 200vw);
    pointer-events:none}
  .floor {top:calc(100% - var(--contact));height:calc(var(--landing) + var(--contact) + 60px);
    background:linear-gradient(#130e0944,transparent 35%),var(--floor);background-position:center top;
    transform:perspective(1600px) rotateX(29deg);transform-origin:center top}
  .wall {top:calc(-360cqh - var(--breathing));bottom:var(--contact);
    background:var(--wall);background-position:center bottom;box-shadow:inset 0 -80px 80px -62px #30231238}
  .wall:before {content:'';position:absolute;inset:auto 0 0;height:1600px;opacity:var(--wear,.17);mask-image:linear-gradient(to top,#000 0 1300px,transparent 1600px);background:
    radial-gradient(ellipse 4% 1.8% at 64% calc(100% - 470px),#5f493e5c,transparent),
    radial-gradient(ellipse 6% 3% at 36% calc(100% - 620px),#57372544,transparent),
    url('/patina.webp') center bottom/100% 1600px no-repeat}
  .plinth {position:absolute;inset:auto 0 0;height:clamp(32px,3vw,53px);background:
    linear-gradient(#fff6,#ffffff10 5%,#0002 8%,#0003 10%,#ffffff12 13%,transparent 23%,#0001 82%,#0005 97%,#000a),var(--paint);
    box-shadow:0 -1px 2px #19171366,0 -6px 11px #241b111a,0 4px 6px #100d0a6b,0 13px 22px #140f0b52}
  .ornate:after{content:'';position:absolute;inset:10px 0 auto;height:14px;background:linear-gradient(#fff9,#0003,#fff9,#0004)}
  .station{position:relative;grid-area:1/1;min-width:0;align-self:end;--cabinet:70%}
  [data-view]{z-index:5;position:absolute;inset:0;width:100%;height:100%;isolation:isolate}
  [data-view]:before{content:'';position:absolute;inset:-12% -10%;opacity:0;pointer-events:none;
    background:radial-gradient(ellipse,#fff9cb33 12%,#ffedb618 53%,transparent 73%);transition:opacity .22s}
  [data-view]:is(:hover,:focus-visible):before{opacity:1}
  .station:before {content:'';position:absolute;z-index:-1;bottom:-34px;left:-9%;width:calc(var(--cabinet) + 20%);height:89px;
    background:radial-gradient(ellipse,#0c0806ea 12%,#100c09a8 42%,transparent 72%);filter:blur(4px)}
  .station:has(:global(.rack)) {--cabinet:100%}
  @media(max-width:1150px){.room{--station:83cqw}}
  @media(max-width:780px){
    .room{--station:90cqw;--breathing:34px;--landing:78px}
    .station {--cabinet:100%}
  }
</style>
