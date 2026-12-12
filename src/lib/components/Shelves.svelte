<script lang="ts">
  import { shelfRows } from '../music/browse.ts';
  import type { Release } from '../music/release.ts';
  import Package from './Package.svelte';
  import Spine from './Spine.svelte';

  let { records, format, open }: {
    records: Release[]; format: string; open: (release: Release) => void;
  } = $props();
  let width = $state(0);
  let limit = $state(5);
  const vinyl = $derived(format === 'Vinyl');
  const shelves = $derived(width ? shelfRows(records, width, vinyl) : []);
  let current = $state<{ id: string; x: number; left: boolean } | null>(null);

  function show(record: Release, button: HTMLElement, filled: number) {
    const pos = button.offsetLeft;
    const end = pos + button.offsetWidth;
    const cover = Math.min(width * .45, vinyl ? 336 : 212);
    const space = width - filled >= cover + 16;
    const left = !space && pos > (width - button.offsetWidth) / 2;
    const rightEdge = space ? filled : end;
    current = { id: record.id, left, x: left ? pos - 7 : rightEdge + 7 };
  }

  function clear() { current = null; }
</script>

<svelte:window onkeydown={e => { if (e.key === 'Escape') clear(); }} />
<section aria-label={format + ' shelves'} class:vinyl>
  <div class="rail">
    <h2>{format} <span> / {records.length}</span></h2>
  </div>
  <div class="cabinet">
    <div bind:clientWidth={width}></div>
    {#each shelves.slice(0,limit) as row}
      {@const filled = row.reduce((sum, spine) => sum + spine.width, 0)}
      {@const active = row.find(s => s.record.id === current?.id)?.record}
      <div class="compartment" role="group" aria-label={format}
        onpointerleave={e => { if (e.pointerType === 'mouse') clear(); }}
        onfocusout={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) clear(); }}>
        {#each row as { record, width: thickness } (record.id)}
          <Spine release={record} width={thickness} tall={vinyl} active={active?.id === record.id}
            preview={node => show(record, node, filled)} open={() => { clear(); open(record); }} />
        {/each}
        {#if active && current}
          <div class="preview" class:left={current.left} style:left={current.x + 'px'}>
            {#key active.id}
              <div class="pull">
                <Package release={active} />
                <div class="caption"><strong>{active.title}</strong>{active.artist}</div>
              </div>
            {/key}
          </div>
        {/if}
      </div>
      <div class="board"></div>
    {/each}
    {#if shelves.length > limit}
      <div class="more"><button class="btn" onclick={() => limit += 5}>Show more shelves</button></div>
    {/if}
  </div>
</section>

<style>
  section { --height: 242px; --lip: clamp(10px,1.3vw,20px); }
  section.vinyl { --height: 392px; }
  .rail { display: flex; align-items: center; padding: 10px var(--inset); background: linear-gradient(#343534,#252625);
    box-shadow: inset 0 1px #fff2, inset 0 -1px #000; }
  h2 { font: 700 12px var(--mono); letter-spacing: .14em; text-transform: uppercase; color: var(--ivory); }
  h2 span { color: var(--muted); font-weight: 400; }
  .cabinet { background: var(--wood); padding-inline: var(--lip); box-shadow: inset 0 2px 3px #000b; }
  .compartment { position: relative; display: flex; align-items: flex-end; isolation: isolate;
    height: calc(var(--height) + 35px); perspective: 1300px;
    background: linear-gradient(#0b0907c9, #16120e88 40%,#13100b55), var(--wood);
    box-shadow: inset 0 13px 22px 4px #000a, inset 0 -12px 24px #0009, inset 0 0 4px #000; }
  .compartment::before { content:''; position:absolute; inset:auto 0 0; height: 17px; z-index: -1;
    background: linear-gradient(#000b, #0005), var(--wood); }
  .board { height: 20px; margin-inline: calc(var(--lip) * -1); background: linear-gradient(#fff2,#160e0766),var(--wood);
    box-shadow: inset 0 1px 1px #fff4, inset 0 -2px 2px #0009, 0 5px 6px #000b; position: relative; z-index: 1; }
  .preview { position: absolute; z-index: 2; bottom: 11px; width: min(45%, 212px); pointer-events: none; }
  .vinyl .preview { width: min(45%, 336px); bottom: 18px; }
  .left { transform: translateX(-100%); }
  .pull { animation: pull-out .21s ease-out both; transform-origin: left center; filter: drop-shadow(5px 7px 11px #000d); }
  .left .pull { transform-origin: right center; --turn: -1; }
  .caption { padding: 7px 10px; background: #121311f5; color: var(--muted); border: var(--rule);
    font-size: 12px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .caption strong { display: block; font-size: 14px; color: var(--ivory); overflow: hidden; text-overflow: ellipsis; }
  @keyframes pull-out {
    from { transform: perspective(660px) rotateY(calc(var(--turn,1) * 76deg)) translateY(4px); }
    to { transform: perspective(660px) rotateY(calc(var(--turn,1) * 5deg)) translateY(0); }
  }
  .more { padding: 25px; text-align: center; background: linear-gradient(#100d09a8,#090909); }
  @media(max-width: 640px) { section { --height: 211px; } section.vinyl { --height: 330px; } }
</style>
