<script lang="ts">
  import { tick } from 'svelte';
  import { shelfRows } from '../music/browse.ts';
  import type { Release } from '../music/release.ts';
  import { prefetch } from './tracks.ts';
  import Package from './Package.svelte';
  import Spine from './Spine.svelte';

  let { records, format, open, matches }: {
    records: Release[]; format: string; open: (release: Release) => void; matches: Set<string> | null;
  } = $props();
  let width = $state(0);
  let limit = $state(5);
  const vinyl = $derived(format === 'Vinyl');
  const shelves = $derived(width ? shelfRows(records, width, vinyl) : []);
  const rows = $derived(Array.from({ length: Math.max(vinyl ? 1 : 2, Math.min(limit,shelves.length)) },
    (_, i) => shelves[i] ?? []));
  let chosen = $state('');
  const active = $derived(records.find(r => r.id === chosen));
  let preview = $state<HTMLButtonElement>()!;
  let stage: HTMLElement;
  let original: HTMLElement;

  $effect(() => {
    const row = active;
    if (!row) return;
    const timer = setTimeout(() => prefetch(row), 450);
    return () => clearTimeout(timer);
  });

  async function show(record: Release, button: HTMLElement) {
    if (chosen === record.id) return;
    original = button;
    chosen = record.id;
    await tick();
    if (!preview || record.id !== chosen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = button.getBoundingClientRect();
    const to = preview.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    const scale = from.height / to.height;
    const pose = (dx:number, dy:number, angle:number, zoom:number) =>
      'translate3d(' + dx + 'px,' + dy + 'px,0) perspective(1200px) rotateY(' + angle + 'deg) scale(' + zoom + ')';
    const target = preview;
    target.style.pointerEvents = 'none';
    const move = target.animate([
      {transform:pose(x,y,-86,scale)},
      {transform:pose(x*.96,y-9,-72,scale*1.04), offset:.22},
      {transform:pose(x*.38,y*.46-18,-26,1.04), offset:.68},
      {transform:pose(0,0,0,1)}
    ], { duration:460, easing:'cubic-bezier(.25,.65,.25,1)' });
    move.finished.then(() => target.style.pointerEvents = '', () => {});
  }

  function clear() { if (!document.querySelector('dialog[open]')) chosen = ''; }
</script>

<svelte:window onkeydown={e => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (document.activeElement === preview) original?.focus();
    clear();
  }
}} />
<section bind:this={stage} class:vinyl aria-label={format + ' shelves'}
  onpointerleave={e => { if (e.pointerType === 'mouse') clear(); }}
  onfocusout={e => { if (e.relatedTarget && !stage.contains(e.relatedTarget as Node) && !(e.relatedTarget as Element).closest('dialog')) clear(); }}>
  <div class="cabinet">
    <div bind:clientWidth={width}></div>
    {#each rows as row, index}
      <div class="bay" role="group" aria-label={format + ' shelf ' + (index+1)} style:--grain={(index*43)%100 + '%'}>
        {#each row as { record, width: thickness, gap } (record.id)}
          <Spine release={record} width={thickness} tall={vinyl} active={active?.id === record.id}
            {gap} match={matches?.has(record.id)}
            preview={node => show(record, node)} open={() => open(record)} />
        {/each}
        {#if !records.length && !index}<p>No {format} releases in this view.</p>{/if}
      </div>
      <div class="board"></div>
    {/each}
    {#if shelves.length > limit}
      <div class="more"><button class="btn" onclick={() => limit += 5}>Show more shelves</button></div>
    {/if}
  </div>
  <aside class:filled={active} aria-label="Sleeve stand">
    <div class="rest">
      {#if active}
        {#key active.id}
          <button bind:this={preview} class="case" data-preview={active.id} aria-label={'Open ' + active.title}
            onclick={() => active && open(active)}>
            <Package release={active} />
          </button>
        {/key}
      {/if}
      <div class="ledge"></div>
      <div class="engraving" aria-live="polite">
        {#if active}
          <strong>{active.title}</strong>
          <span>{active.artist} {active.year ? ' · ' + active.year : ''}</span>
        {:else}
          <span class="eyebrow">{format} · {records.length}</span>
          <span>Hover or focus a spine</span>
        {/if}
      </div>
    </div>
  </aside>
</section>

<style>
  section {--height:238px;--edge:clamp(12px,1.55vw,24px);display:grid;grid-template-columns:minmax(0,1fr) 29%;
    gap:clamp(28px,4vw,70px);align-items:start;min-height:calc(100dvh - 260px)}
  .vinyl {--height:380px}
  .cabinet {min-width:0;align-self:stretch;display:flex;flex-direction:column;background:var(--timber);
    padding:var(--edge) var(--edge) 0;box-shadow:var(--join),10px 24px 30px #0009;border-radius:4px;
    position:relative;border-bottom:10px solid #2a1e16}
  .bay {position:relative;display:flex;align-items:end;isolation:isolate;min-height:calc(var(--height) + 32px);
    background:linear-gradient(#130e0ae6,#170e0980 34%,#18100830 77%,#221a1399),var(--wood);
    background-position:center,center var(--grain);background-size:auto,125% auto;
    box-shadow:inset 0 15px 25px 6px #000a,inset 0 -12px 26px #0007,inset 0 0 5px #000}
  .bay:has(+ .board:last-child) {flex:1}
  .bay:before {content:'';position:absolute;inset:auto 0 0;height:18px;z-index:-1;
    background:linear-gradient(#100a0790,#1a120c33),var(--wood);clip-path:polygon(2% 0,98% 0,100% 100%,0 100%)}
  .board {height:var(--edge);margin-inline:calc(-1 * var(--edge));background:var(--timber);box-shadow:var(--join);
    position:relative;border-radius:1px}
  .board:nth-child(4n) {background-position:center,center 25%}
  p {margin:auto;color:var(--muted)}
  aside {position:sticky;top:clamp(22px,18vh,210px);display:grid;align-content:center;min-height:400px;z-index:3}
  .rest {position:relative;display:grid;justify-items:center;align-content:end;min-height:360px}
  .vinyl .rest {min-height:415px}
  :global(body:has(dialog.detail[open])) .case {visibility:hidden}
  .case {width:86%;max-width:286px;display:block;position:relative;z-index:1;filter:drop-shadow(6px 12px 9px #0008)}
  .vinyl .case {max-width:365px;width:98%}
  .case:after {position:absolute;content:'';inset:2px 100% 2px -5px;
    background:linear-gradient(90deg,#282826,#898783,#121212);border-radius:1px}
  .vinyl .case:after {left:-2px;background:#a29784}
  .ledge {height:16px;width:100%;margin-top:3px;background:var(--timber);box-shadow:var(--join),0 10px 14px #000a;
    border-radius:2px;position:relative}
  .ledge:before {content:'';position:absolute;inset:-15px 0 100%;background:linear-gradient(#423427,#88715b);
    clip-path:polygon(5% 0,95% 0,100% 100%,0 100%)}
  .engraving {text-align:center;min-height:96px;display:grid;align-content:start;gap:6px;padding:24px 5px;
    font-size:14px;color:#d2c2a8;overflow-wrap:anywhere;text-shadow:0 1px 2px black}
  strong {font:italic 600 21px Georgia,serif;color:var(--gold)}
  .more {padding:24px;text-align:center;background:linear-gradient(#100d09a8,#090909)}
  @media(max-width:780px){
    section {display:block;--height:210px}
    .vinyl {--height:322px}
    .cabinet {min-height:65vh}
    aside {display:none}
    aside.filled {display:block;position:fixed;inset:auto 10px 8px;top:auto;min-height:0;
      background:var(--timber);box-shadow:var(--join),0 -5px 24px #000a;border-radius:4px}
    .rest,.vinyl .rest {grid-template-columns:104px 1fr;min-height:0;align-items:center;padding:10px}
    .ledge {display:none}
    .engraving {min-height:0;padding:6px;max-height:120px;overflow:auto}
    strong {font-size:17px}
    section:has(.filled){padding-bottom:135px}
  }
</style>
