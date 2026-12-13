<script lang="ts">
  import { tick } from 'svelte';
  import { shelfRows, displayFormat, divider, type Sort } from '../music/browse.ts';
  import type { Release } from '../music/release.ts';
  import { prefetch } from './tracks.ts';
  import Package from './Package.svelte';
  import Spine from './Spine.svelte';

  let { records, groupBy, open, matches }: {
    records: Release[]; groupBy?: Sort; open: (release: Release) => void; matches: Set<string> | null;
  } = $props();
  let width = $state(0);
  let limit = $state(120);
  const shelves = $derived(width ? shelfRows(records, width, groupBy) : []);
  const rows = $derived.by(() => {
    if (!shelves.length) return [{ format:'CD', slots:[] }];
    if (records.length <= limit) return shelves;
    const counts = new Map<string, number>();
    return shelves.filter(row => {
      const shown = counts.get(row.format) ?? 0;
      counts.set(row.format, shown + row.slots.length);
      return shown < limit || row.slots.some(s => matches?.has(s.record.id));
    });
  });
  let chosen = $state('');
  const active = $derived(records.find(r => r.id === chosen));
  let preview = $state<HTMLButtonElement>()!;
  let flight: Animation | undefined;
  let previous = -Infinity;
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
    flight?.cancel();
    const now = performance.now();
    const sweeping = now - previous < 180;
    previous = now;
    original = button;
    chosen = record.id;
    await tick();
    if (!preview || record.id !== chosen || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (sweeping) {
      flight = preview.animate([{transform:'rotateY(-7deg) scale(.97)'},{transform:'none'}],{duration:90});
      return;
    }
    const lean = getComputedStyle(button).getPropertyValue('--lean') || '0deg';
    const from = button.getBoundingClientRect();
    const to = preview.getBoundingClientRect();
    const x = from.left + from.width / 2 - to.left - to.width / 2;
    const y = from.top + from.height / 2 - to.top - to.height / 2;
    const scale = from.height / to.height;
    const pose = (dx:number, dy:number, angle:number, zoom:number) =>
      'translate3d(' + dx + 'px,' + dy + 'px,0) perspective(1200px) rotateY(' + angle + 'deg) scale(' + zoom + ')';
    const target = preview;
    target.style.pointerEvents = 'none';
    flight = target.animate([
      {transform:'translate(' + x + 'px,' + y + 'px) rotate(' + lean + ') ' + pose(0,0,-86,scale)},
      {transform:pose(x*.96,y-9,-72,scale*1.04), offset:.22},
      {transform:pose(x*.38,y*.46-18,-26,1.04), offset:.68},
      {transform:pose(0,0,0,1)}
    ], { duration:360, easing:'cubic-bezier(.25,.65,.25,1)' });
    flight.finished.then(() => target.style.pointerEvents = '', () => target.style.pointerEvents = '');
  }

  function clear() { if (!document.querySelector('dialog[open]')) chosen = ''; }
</script>

<svelte:window onkeydown={e => {
  if (e.key === 'Escape' && !document.querySelector('dialog[open]')) {
    if (document.activeElement === preview) original?.focus();
    clear();
  }
}} />
<section bind:this={stage} aria-label="Record shelves"
  onpointerleave={e => { if (e.pointerType === 'mouse') clear(); }}
  onfocusout={e => { if (e.relatedTarget && !stage.contains(e.relatedTarget as Node) && !(e.relatedTarget as Element).closest('dialog')) clear(); }}>
  <div class="cabinet">
    <div bind:clientWidth={width}></div>
    {#each rows as row, index}
      {@const vinyl = row.format === 'Vinyl'}
      <div class="bay" class:vinyl
        role="group" aria-label={row.format + ' shelf ' + (index+1)} style:--grain={(index*43)%100 + '%'}>
        <div class="side left"></div><div class="side right"></div>
        {#if row.format === 'CD'}<i class="rail"></i><i class="rail second"></i>{/if}
        {#each row.slots as { record, width: thickness, gap, label } (record.id)}
          {#if label}
            <div class="divider" title={label} style:width={divider + 'px'}><span>{label}</span></div>
          {/if}
          <Spine release={record} width={thickness} tall={vinyl} active={active?.id === record.id}
            {gap} match={matches?.has(record.id)}
            preview={node => show(record, node)} open={() => open(record)} />
        {/each}
        {#if !records.length && !index}<p>No releases in this view.</p>{/if}
      </div>
      <div class="board" class:floating={row.format === 'CD' && index < rows.length - 1}></div>
    {/each}
    {#if shelves.length > rows.length}
      <div class="more"><button class="btn" onclick={() => limit += 120}>Show more shelves</button></div>
    {/if}
    <div class="cupboard" aria-hidden="true"><div></div><div></div></div>
  </div>
  <aside class:vinyl={active && displayFormat(active) === 'Vinyl'} class:filled={active} aria-label="Sleeve stand">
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
          <span class="eyebrow">Sleeve stand</span>
          <span>Hover or focus a spine</span>
        {/if}
      </div>
    </div>
  </aside>
</section>

<style>
  section {--edge:clamp(12px,1.42vw,24px);display:grid;grid-template-columns:var(--cabinet) minmax(0,1fr);
    gap:clamp(22px,3.8vw,66px);align-items:start;flex:1}
  .cabinet {min-width:0;align-self:stretch;display:flex;flex-direction:column;background:var(--timber);
    padding:var(--edge) var(--edge) 0;box-shadow:var(--join),9px 16px 27px #0009,0 6px 6px #000b;border-radius:4px;
    position:relative;border-bottom:10px solid #2a1e16}
  .bay {--height:206px;--depth:18px;position:relative;display:flex;align-items:end;isolation:isolate;
    height:calc(var(--height) + 32px);flex:none;content-visibility:auto;
    background:linear-gradient(#130e0af0,#170e09a8 34%,#18100870 77%,#221a1399),var(--wood);
    background-position:center,center var(--grain);background-size:auto,125% auto;
    box-shadow:inset 0 15px 25px 6px #000a,inset 0 -12px 26px #0007,inset 0 0 5px #000}
  .bay.vinyl {--height:342px}
  .bay:before {content:'';position:absolute;inset:auto 0 0;height:var(--depth);z-index:-1;
    background:linear-gradient(#100a0790,#1a120c33),var(--wood)}
  .side {position:absolute;z-index:-1;inset:0 auto 0 0;width:var(--depth);
    background:linear-gradient(90deg,#21171055,#0c0705ca),var(--wood);
    clip-path:polygon(0 0,100% var(--depth),100% calc(100% - var(--depth)),0 100%)}
  .right {left:auto;right:0;transform:scaleX(-1);filter:brightness(.65)}
  .rail {position:absolute;top:0;bottom:var(--depth);left:13%;width:9px;z-index:-1;
    background:repeating-linear-gradient(transparent 0 10px,#111 10px 15px) center / 3px 100% no-repeat,
      linear-gradient(#000c,transparent 35%),linear-gradient(90deg,#211c16,#7b7365 27%,#423e38 88%,#171411);
    box-shadow:2px 0 4px #0008}
  .second {left:auto;right:13%}
  .divider {height:calc(var(--height) + 14px);display:grid;place-items:center;flex:none;
    background:linear-gradient(90deg,#251b12,#8e7554 17%,#564029 75%,#211608);box-shadow:3px 1px 5px #000a;
    border-radius:3px 3px 0 0}
  .divider span {writing-mode:vertical-rl;max-height:calc(var(--height) - 6px);white-space:nowrap;overflow:hidden;
    text-overflow:ellipsis;padding:9px 3px;color:#271c0f;background:linear-gradient(90deg,#92754b,#eddaa5 76%,#bca272);
    box-shadow:0 1px 3px #0e0904;border-radius:2px;font:bold 12px/1.15 var(--sans);letter-spacing:.02em}
  .board {height:var(--edge);margin-inline:calc(-1 * var(--edge));background:var(--timber);box-shadow:var(--join);
    position:relative;border-radius:1px}
  .floating {margin:0 2px;height:13px;box-shadow:var(--join),0 6px 8px #000c;z-index:1}
  .board:nth-child(4n) {background-position:center,center 25%}
  .cupboard {flex:1;min-height:clamp(88px,15vh,185px);background:#130e0a;display:flex;gap:3px;margin:2px 0 var(--edge)}
  .cupboard div {flex:1;background:var(--timber);box-shadow:var(--join);position:relative}
  .cupboard div:last-child {transform:scaleX(-1);background-position:center,center 76%}
  .cupboard div:after {content:'';position:absolute;right:6%;top:32%;width:13px;height:13px;border-radius:50%;
    background:radial-gradient(at 39% 25%,#fff0c4,#a38350 45%,#46331d 80%);box-shadow:1px 3px 3px #000b}
  p {margin:auto;color:var(--muted)}
  aside {position:sticky;top:clamp(22px,18vh,210px);display:grid;align-content:center;min-height:400px;z-index:3}
  .rest {position:relative;display:grid;justify-items:center;align-content:end;min-height:360px}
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
    section {display:flex;flex-direction:column;gap:0}
    .bay {--height:196px}
    .bay.vinyl {--height:305px}
    .cabinet {flex:1}
    aside {display:none}
    aside.filled {align-self:stretch;display:block;position:sticky;bottom:8px;top:auto;min-height:0;
      margin:-128px 8px 0;background:var(--timber);box-shadow:var(--join),0 -5px 24px #000a;border-radius:4px}
    .rest {grid-template-columns:104px 1fr;min-height:0;align-items:center;padding:10px}
    .ledge {display:none}
    .engraving {min-height:0;padding:6px;max-height:120px;overflow:auto}
    strong {font-size:17px}
    section:has(.filled) .cupboard{min-height:150px}
  }
</style>
