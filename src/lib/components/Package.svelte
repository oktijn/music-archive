<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { displayFormat } from '../music/formats.ts';
  import { getFormats } from './formats.ts';
  import Artwork from './Artwork.svelte';

  let { release, large = false, shelved = false }: { release: Release; large?: boolean; shelved?: boolean } = $props();
  const formats = getFormats();
  const format = $derived(displayFormat(release, formats()));
</script>

<div class="package" class:vinyl={format === 'Vinyl'} class:cd={format === 'CD'} class:shelved>
  <div class="face">
    <Artwork {release} {large} eager={!shelved} />
    {#if shelved}
      <span class="sleeve-label">{release.artist}<strong>{release.title}</strong></span>
    {/if}
  </div>
</div>

<style>
  .package { position: relative; filter: drop-shadow(2px 6px 6px #0009); }
  .face { position: relative; border: 1px solid #111; background: #191918; }
  .cd { padding: 1.3% 1.4% 1.3% 11%; border-radius: 2px;
    background: linear-gradient(90deg, #e1e2d9a1, #343532 1.6%, #0c0d0e 3% 9%, #999 10%, #222 11%, #c8c9c778 95%, #acada888);
    box-shadow: inset 0 1px 2px #ffffffe0, inset 0 -2px 2px #eee6, 0 0 0 1px #000; }
  .cd::before { content: ''; position: absolute; left: 3%; height: 97%; width: 6%;
    background: repeating-linear-gradient(90deg, #ffffff35 0 1px, #0006 1px 3px); }
  .cd .face::after { content: ''; position: absolute; inset: 0;
    background: linear-gradient(130deg,#ffffff1e 0%, #fff1 23%,transparent 23.4% 77%,#ffffff0d 78%);
    border: 1px solid #fff3; }
  .vinyl { padding-right: 14%; }
  .vinyl::before { content:''; position:absolute; width: 84%; aspect-ratio: 1; right: 0; top: 1%;
    border-radius:50%; background: repeating-radial-gradient(circle,#1116 1px,#fff1 2px,#1116 3px),
    conic-gradient(#101010,#49494b 22%,#080808 31%,#141414 61%,#444 76%,#101010);
    box-shadow: inset 0 0 0 3px #0a0a0a,0 0 1px #aaa; }
  .vinyl .face { border-left: 2px solid #9997; box-shadow: 3px 1px 3px #000b; }
  .sleeve-label {position:absolute;inset:auto 0 0;padding:8% 6%;background:#151412de;color:#e5d7ba;
    font:12px/1.3 var(--sans);text-align:left;overflow-wrap:anywhere;max-height:85%;overflow:hidden}
  .sleeve-label strong {display:block;font:italic 600 18px/1.2 Georgia,serif}
  .face:has(:global(img)) .sleeve-label {display:none}
  .shelved {height:100%;padding-right:0}
  .shelved.vinyl::before {display:none}
  .shelved.cd {padding-right:1.4%}
</style>
