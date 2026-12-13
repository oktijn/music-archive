<script lang="ts">
  import { interiorImage, type Decoration } from '../../room/catalogue.ts';
  import type { Release } from '../../music/release.ts';
  import Artwork from '../Artwork.svelte';
  import Stereo from './Stereo.svelte';

  let { item, view, open, album, small = false }: {
    item:Decoration; view:string; open:boolean; album?:Release; small?:boolean
  } = $props();
</script>

<div class="object" class:framed={item.category === 'album' || item.category === 'painting'}>
  {#if item.category === 'window'}
    <img alt="" src={interiorImage(view, small)} decoding="async" />
    {#each ['window-closed','window-open'] as asset,i}
      {#if !small || i === Number(open)}
        <img alt="" src={interiorImage(asset,small)} class:hidden={i !== Number(open)} />
      {/if}
    {/each}
  {:else if item.category === 'stereo'}
    <Stereo />
  {:else if item.category === 'album' && album}
    <Artwork release={album} large={!small} />
  {:else if item.asset}
    <img alt="" src={interiorImage(item.asset,small)} decoding="async" />
  {/if}
</div>

<style>
  .object {width:100%;height:100%;position:relative;pointer-events:none}
  img {display:block;position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
  .hidden {visibility:hidden}
  .framed {background:#e8e3d8;box-shadow:0 0 0 1px #191919,0 4px 8px #0005;
    border:solid #2b261e;border-width:clamp(2px,.4vw,9px);padding:4%}
  .framed img {position:static}
</style>
