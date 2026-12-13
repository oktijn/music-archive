<script lang="ts">
  import type { Sort } from '../music/browse.ts';
  import { batchSize, shelfRows, type Shelf } from '../music/shelves.ts';
  import { displayFormat } from '../music/formats.ts';
  import { getArtwork } from './artwork.svelte.ts';
  import { getFormats } from './formats.ts';
  import type { Release } from '../music/release.ts';
  import { prefetch } from './tracks.ts';
  import Package from './Package.svelte';
  import Spine from './Spine.svelte';

  let { records, groupBy, open, matches, reverse }: {
    records: Release[]; groupBy?: Sort; reverse:boolean; open: (release: Release) => void; matches: Set<string> | null;
  } = $props();
  let width = $state(0);
  let limit = $state(batchSize);
  const artwork = getArtwork();
  const formats = getFormats();
  const shelves = $derived(shelfRows(records, width, groupBy, formats(),
    row => Boolean(row.artwork || artwork.versions[row.id]?.startsWith('local-')),reverse));
  const rows = $derived.by(():Shelf[] => {
    if (!shelves.length) return [{ format:'CD', height:206, slots:[], label:'', stackEligible:false }];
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
  let stage: HTMLElement;
  let original: HTMLElement;

  $effect(() => {
    const row = active;
    if (!row) return;
    const timer = setTimeout(() => prefetch(row), 450);
    return () => clearTimeout(timer);
  });

  function show(record: Release, button: HTMLElement) {
    original = button;
    chosen = record.id;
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
      <div class="bay" style:--height={row.height + 'px'}
        role="group" aria-label={row.format + ' shelf ' + (index+1)} style:--grain={(index*43)%100 + '%'}>
        <div class="side left"></div><div class="side right"></div>
        {#each row.slots as slot (slot.record.id)}
          {@const record = slot.record}
          <Spine {slot} tall={vinyl} active={active?.id === record.id} match={matches?.has(record.id)}
            preview={node => show(record, node)} open={() => open(record)} />
        {/each}
        {#if !records.length && !index}<p>No releases in this view.</p>{/if}
      </div>
      <div class="board" class:labelled={row.label} class:floating={row.format === 'CD' && index < rows.length - 1}>
        {#if row.label}<span class="plate" title={row.label}>{row.label}</span>{/if}
      </div>
    {/each}
    {#if shelves.length > rows.length}
      <div class="more"><button class="btn" onclick={() => limit += batchSize}>Show more shelves</button></div>
    {/if}
    <div class="cupboard" aria-hidden="true"><div></div><div></div></div>
  </div>
  <div class="stand">
    <i class="rail"></i><i class="rail second"></i>
    <aside class:vinyl={active && displayFormat(active,formats()) === 'Vinyl'} class:filled={active} aria-label="Sleeve stand">
      <div class="rest">
        {#if active}
            <button bind:this={preview} class="case" data-preview={active.id} aria-label={'Open ' + active.title}
              onclick={() => active && open(active)}>
              <Package release={active} />
            </button>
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
  </div>
</section>

<style>
  section {--edge:clamp(12px,1.42vw,24px);display:grid;grid-template-columns:var(--cabinet) minmax(0,1fr);
    gap:clamp(22px,3.8vw,66px);align-items:start;flex:1}
  .cabinet {min-width:0;align-self:stretch;display:flex;flex-direction:column;background:var(--timber);
    padding:var(--edge) var(--edge) 0;box-shadow:var(--join),9px 16px 27px #0009,0 6px 6px #000b;border-radius:4px;
    position:relative;border-bottom:10px solid #2a1e16}
  .bay {--depth:18px;position:relative;display:flex;align-items:end;isolation:isolate;
    height:calc(var(--height) + 32px);flex:none;content-visibility:auto;
    background:linear-gradient(#130e0af0,#170e09a8 34%,#18100870 77%,#221a1399),var(--wood);
    background-position:center,center var(--grain);background-size:auto,125% auto}
  .bay:after {content:"";position:absolute;inset:0;pointer-events:none;z-index:-1;
    box-shadow:inset 0 15px 25px 6px #000a,inset 0 -12px 26px #0007,inset 0 0 5px #000}
  .bay:before {content:'';position:absolute;inset:auto 0 0;height:var(--depth);z-index:-1;
    background:linear-gradient(#100a0790,#1a120c33),var(--wood)}
  .side {position:absolute;z-index:-1;inset:0 auto 0 0;width:var(--depth);
    background:linear-gradient(90deg,#21171055,#0c0705ca),var(--wood);
    clip-path:polygon(0 0,100% 0,100% calc(100% - var(--depth)),0 100%)}
  .right {left:auto;right:0;transform:scaleX(-1);filter:brightness(.65)}
  .board {height:var(--edge);background:var(--timber);box-shadow:var(--join);flex:none;
    position:relative;border-radius:1px}
  .floating {height:13px;box-shadow:var(--join),0 6px 8px #000c;z-index:1}
  .board.labelled {height:32px}
  .plate {position:absolute;top:5px;height:22px;left:50%;transform:translateX(-50%);min-width:min(100%,82px);max-width:98%;width:max-content;border-inline:3px solid transparent;
    background:linear-gradient(#e0c58e,#b19463 85%,#785f3c) padding-box;color:#271c0f;
    box-shadow:inset 0 1px #ffedc5,inset 0 -1px #342815;
    font:bold 12px/22px var(--sans);text-shadow:0 1px #f6e5bb80;text-align:center;padding:0 5px;
    white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .board:nth-child(4n) {background-position:center,center 25%}
  .cupboard {flex:1;min-height:clamp(88px,15vh,185px);background:#130e0a;display:flex;gap:3px;margin:2px 0 var(--edge)}
  .cupboard div {flex:1;background:var(--timber);box-shadow:var(--join);position:relative}
  .cupboard div:last-child {transform:scaleX(-1);background-position:center,center 76%}
  .cupboard div:after {content:'';position:absolute;right:6%;top:32%;width:13px;height:13px;border-radius:50%;
    background:radial-gradient(at 39% 25%,#fff0c4,#a38350 45%,#46331d 80%);box-shadow:1px 3px 3px #000b}
  p {margin:auto;color:var(--muted)}
  .stand {--sticky:clamp(12px,12vh,130px);--ledge-y:clamp(205px,21vw,322px);--caption:118px;--lip:16px;position:relative;align-self:stretch}
  /* Stop at the ledge center when either the stand or the document runs out of scroll. */
  .rail {--center:calc(var(--ledge-y) + var(--lip)/2);position:absolute;top:var(--center);
    bottom:max(calc(var(--caption) + var(--lip)/2),calc(100cqh - var(--base) - var(--toe) - var(--sticky) - var(--center)));
    left:15%;width:7px;container:travel / size}
  @container travel (height > 18px) {
    .rail:before {content:'';position:absolute;inset:0;border-radius:2px;
    background:repeating-linear-gradient(transparent 0 11px,#211c17 11px 16px) center / 2px 100% no-repeat,
      linear-gradient(90deg,#453e35,#c8c0b3 30%,#827a6f 84%,#423c32);box-shadow:2px 1px 4px #160d0644}
    .rail:after {content:'';position:absolute;inset:-5px -4px;--stop:radial-gradient(circle,#382d20 1px,#c7beb0 2px,#625a4f 4px,#302820 80%);
      background:var(--stop) top/100% 10px no-repeat,var(--stop) bottom/100% 10px no-repeat;
      filter:drop-shadow(1px 2px 2px #1c120755)}
  }
  .second {left:auto;right:15%}
  aside {position:sticky;top:var(--sticky);z-index:3}
  .rest {position:relative;display:grid;justify-items:center;align-items:end;
    grid-template-rows:var(--ledge-y) var(--lip) var(--caption);grid-template-columns:100%}
  :global(body:has(dialog.detail[open])) .case {visibility:hidden}
  .case {grid-row:1;animation:settle .2s ease-out;width:86%;max-width:286px;display:block;position:relative;z-index:1;filter:drop-shadow(6px 12px 9px #0008)}
  @keyframes settle {from {transform:translateY(-4px)}}
  .vinyl .case {max-width:365px;width:98%}
  .case:after {position:absolute;content:'';inset:2px 100% 2px -5px;
    background:linear-gradient(90deg,#282826,#898783,#121212);border-radius:1px}
  .vinyl .case:after {left:-2px;background:#a29784}
  .ledge {grid-row:2;height:var(--lip);width:100%;background:var(--timber);box-shadow:var(--join),0 10px 14px #000a;
    border-radius:2px;position:relative}
  .ledge:before {content:'';position:absolute;inset:-15px 0 100%;background:linear-gradient(#423427,#88715b);
    clip-path:polygon(5% 0,95% 0,100% 100%,0 100%)}
  .ledge:after {content:'';position:absolute;inset:0;
    background:radial-gradient(circle at calc(15% + 3px) 50%,#a99673 1px,#39271b 2px,transparent 3px),
      radial-gradient(circle at calc(85% - 3px) 50%,#a99673 1px,#39271b 2px,transparent 3px)}
  .engraving {align-self:start;grid-row:3;text-align:center;display:grid;gap:6px;padding:24px 5px 6px;
    font-size:14px;color:#eee0c8;overflow-wrap:anywhere;text-shadow:0 1px 2px black}
  .engraving > * {display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;line-clamp:2;overflow:hidden}
  strong {font:italic 600 21px Georgia,serif;color:var(--gold)}
  @media(min-width:781px) {
    .engraving {width:83%;border:1px solid #342e25;border-top:none;padding:12px 8px;
      background:var(--metal);box-shadow:var(--join),1px 5px 8px #150c0640}
    .engraving strong {font-size:clamp(16px,1.4vw,20px)}
    .engraving .eyebrow {color:var(--gold)}
  }
  .more {padding:24px;text-align:center;background:linear-gradient(#100d09a8,#090909)}
  @media(max-width:780px){
    section {display:flex;flex-direction:column;gap:0}
    .stand {display:contents}
    .rail {display:none}
    .cabinet {flex:1}
    aside {display:none}
    aside.filled {align-self:stretch;display:block;position:sticky;bottom:8px;top:auto;min-height:0;
      margin:-128px 8px 0;background:var(--timber);box-shadow:var(--join),0 -5px 24px #000a;border-radius:4px}
    .rest {grid-template-rows:auto;grid-template-columns:104px 1fr;min-height:0;align-items:center;padding:10px}
    .ledge {display:none}
    .engraving {grid-row:1;grid-column:2;align-self:center;min-height:0;padding:6px;max-height:120px;overflow:auto}
    strong {font-size:17px}
    section:has(.filled) .cupboard{min-height:150px}
  }
</style>
