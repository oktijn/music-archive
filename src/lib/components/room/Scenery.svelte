<script lang="ts">
  import type { Release } from '../../music/release.ts';
  import { decoration } from '../../room/catalogue.ts';
  import { ownedArtwork, type RoomConfig } from '../../room/configuration.ts';
  import Decoration from './Decoration.svelte';

  let { config, records, index, toggle, busy }: {
    config:RoomConfig; records:Release[]; index:number; toggle:()=>void; busy:boolean
  } = $props();
  // Wide furniture can leave a narrower window entirely beyond the opposite edge.
  function visibleWindow(node: HTMLButtonElement) {
    const observer = new IntersectionObserver(([entry]) => {
      node.inert = !entry.isIntersecting;
    }, { rootMargin:'10000px 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }
  const floorScale = $derived(Math.min(...config.positions.map(pos => {
    const item = decoration(pos.lower?.id);
    return item ? (pos.upper ? 49 : 90) / item.scale : 100;
  })));
</script>

{#each config.positions as position,i}
  {@const upper = decoration(position.upper?.id)}
  {@const lower = decoration(position.lower?.id)}
  <div class="gap" style:--floor-limit={floorScale + 'cqh'} class:first={i === 0} inert={i !== index && i !== index + 1} style:--position={'var(--gap-' + i + ')'}>
    {#if upper}
      <div class="mounted" style:--scale={upper.scale} style:--ratio={upper.ratio}>
        {#if upper.interaction === 'open'}
          <button {@attach visibleWindow} aria-label={config.open ? 'Close window' : 'Open window'} onclick={toggle}
            disabled={busy} title={config.open ? 'Close window' : 'Open window'}>
            <Decoration item={upper} view={config.view} open={config.open} />
          </button>
        {:else}
          <Decoration item={upper} view={config.view} open={config.open}
            album={ownedArtwork(records,position.upper?.releaseId)} />
        {/if}
      </div>
    {/if}
    {#if lower}
      <div class="standing" class:plant={lower.category === 'plant'}
        style:--scale={lower.scale} style:--ratio={lower.ratio}>
        <Decoration item={lower} view={config.view} open={config.open} />
      </div>
    {/if}
  </div>
{/each}

<style>
  .gap {position:absolute;z-index:1;inset-block:0;left:var(--position);width:1px;container-type:size;pointer-events:none}
  .mounted,.standing {position:absolute;left:0;aspect-ratio:var(--ratio);height:calc(var(--scale) * min(var(--unit),var(--floor-limit)))}
  .first>div {left:auto;right:0}
  .mounted {height:min(calc(var(--scale) * var(--unit)),40cqh);top:min(7cqh,82px);filter:drop-shadow(3px 6px 6px #160f0a38)}
  button {width:100%;height:100%;display:block;pointer-events:auto}
  button:focus-visible {outline-offset:-4px}
  .standing {bottom:0;filter:drop-shadow(6px 7px 5px #110c081f)}
  .standing:before {content:'';position:absolute;inset:auto -12% -3% -12%;height:10%;
    background:radial-gradient(ellipse,#15110dc9,transparent 71%)}
  .plant:before {inset:auto 26% -1.6%;height:4%}
  @media(max-width:780px){
    .mounted {top:0;height:68px;transform:translateX(calc(-100% + var(--peek) - 12px))}
    .first .mounted {transform:translateX(calc(100% - var(--peek) + 12px))}
  }
</style>
