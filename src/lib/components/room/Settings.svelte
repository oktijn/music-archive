<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { decoration, decorations, floors, interiorImage, locations, views, walls, type Level } from '../../room/catalogue.ts';
  import { compatible, ownedArtwork, type RoomConfig } from '../../room/configuration.ts';
  import type { Release } from '../../music/release.ts';
  import Decoration from './Decoration.svelte';

  let { config, records, save, close, busy, error }: {
    config:RoomConfig; records:Release[]; save:(room:RoomConfig)=>void; close:()=>void; busy:boolean; error:string
  } = $props();

  let dialog: HTMLDialogElement;
  let draft = $state(untrack(() => structuredClone(config)));
  let index = $state(0);
  let level = $state<Level>('lower');
  const levels: Level[] = ['upper','lower'];
  const names = ['Home','Collection','Wishlist'];
  const selected = $derived(draft.positions[index][level]);
  const owned = $derived(records.filter(r => r.status === 'Owned' && !r.deletedAt)
    .sort((a,b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title)));
  const currentAlbum = $derived(ownedArtwork(owned, selected?.releaseId) ?? owned[0]);
  const blocked = $derived(!compatible(draft,index,'upper','window'));
  const keys = <T extends object>(list:T) => Object.keys(list) as (keyof T)[];

  function choose(id: string) {
    if (!id) draft.positions[index][level] = null;
    else if (compatible(draft,index,level,id)) {
      draft.positions[index][level] = id === 'album' ? {id,releaseId:currentAlbum.id} : {id};
    }
  }

  onMount(() => {
    dialog.showModal();
    return () => dialog.close();
  });
</script>

<dialog bind:this={dialog} aria-labelledby="room-title" oncancel={e => { e.preventDefault(); if (!busy) close() }}>
  <header><h2 id="room-title">Room settings</h2><span>Choose an upper or lower slot</span></header>
  <div class="inside" inert={busy}>
    <div class="model" data-wall={draft.wall} data-floor={draft.floor} role="group" aria-label="Room miniature">
      {#each draft.positions as pos,i}
        <div class="pair">
          {#each levels as side}
            {@const placed = pos[side]}
            {@const item = decoration(placed?.id)}
            {@const label = locations[i] + ' · ' + side + ' · ' + (item?.name ?? 'Empty')}
            <button title={label} aria-label={label} aria-pressed={i === index && side === level}
              onclick={() => {index = i; level = side}}>
              {#if item}
                <span class="sample" style:--ratio={item.ratio} style:--scale={item.scale}>
                  <Decoration {item} view={draft.view} open={draft.open} album={ownedArtwork(owned, placed?.releaseId)} small />
                </span>
              {:else}<span class="plus">+</span>{/if}
            </button>
          {/each}
        </div>
        {#if i < 3}
          <div class="mini" class:amp={i === 0}>
            <div></div><div></div><div></div>
            <strong title={names[i]}>{names[i]}</strong>
          </div>
        {/if}
      {/each}
    </div>

    <h3 class="eyebrow">{locations[index]} · {level === 'lower' ? 'Floor' : 'Wall'}</h3>
    <div class="choices" role="group" aria-label="Decorations">
      <button aria-pressed={!selected} onclick={() => choose('')}><span>—</span>Empty</button>
      {#each decorations.filter(d => d.level === level) as item}
        {@const unavailable = !compatible(draft,index,level,item.id) || (item.id === 'album' && !owned.length)}
        <button aria-pressed={selected?.id === item.id} disabled={unavailable} onclick={() => choose(item.id)}>
          <span>
            <span class="sample" style:--scale={item.scale} style:--ratio={item.ratio}>
              <Decoration {item} view={draft.view} open={draft.open} album={currentAlbum} small />
            </span>
          </span>
          {item.name}
        </button>
      {/each}
    </div>
    {#if level === 'upper' && blocked}
      <p>The window is already installed. Clear its slot to move it.</p>
    {/if}
    {#if selected?.id === 'window'}
      <h3 class="eyebrow">Outside view</h3>
      <div class="views">
        {#each views as [id,name]}
          <button aria-pressed={draft.view === id} onclick={() => draft.view = id}>
            <img src={interiorImage(id,true)} alt="" />{name}
          </button>
        {/each}
      </div>
    {:else if selected?.id === 'album'}
      <label>Owned album
        <select value={selected.releaseId} onchange={e => draft.positions[index].upper = { id:'album',releaseId:e.currentTarget.value }}>
          {#each owned as r (r.id)}
            <option value={r.id}>{r.artist} — {r.title} {r.editionYear ?? r.year ?? ''} {r.format ?? ''}</option>
          {/each}
        </select>
      </label>
    {/if}

    <div class="finishes">
      <div>
        <h3 class="eyebrow">Wall</h3>
        <div class="options">
          {#each keys(walls) as id}
            <button aria-pressed={draft.wall === id} onclick={() => draft.wall = id}>
              <i data-wall={id}></i>{walls[id]}
            </button>
          {/each}
        </div>
      </div>
      <div>
        <h3 class="eyebrow">Floor</h3>
        <div class="options">
          {#each keys(floors) as id}
            <button aria-pressed={draft.floor === id} onclick={() => draft.floor = id}>
              <i data-floor={id}></i>{floors[id]}
            </button>
          {/each}
        </div>
      </div>
    </div>
  </div>
  <footer>
    {#if error}<p role="alert">{error}</p>{/if}
    <button class="hardware" disabled={busy} onclick={close}><span>Cancel</span></button>
    <button class="hardware" disabled={busy} onclick={() => save($state.snapshot(draft))}><span><i class="lamp on"></i>{busy ? 'Saving…' : 'Save'}</span></button>
  </footer>
</dialog>

<style>
  dialog {width:min(960px,96vw);max-width:100%;max-height:94dvh;padding:0;border:1px solid #676662;
    background:var(--metal);box-shadow:0 12px 40px #0008;color:var(--ivory);border-radius:5px}
  dialog::backdrop {background:#0d0e0cb8;backdrop-filter:blur(4px)}
  header,footer {display:flex;align-items:center;gap:12px;padding:14px 22px;position:sticky;z-index:2}
  header {top:0;background:var(--silver);color:#322f2c;justify-content:space-between}
  h2 {font:italic 600 24px Georgia,serif;text-shadow:0 1px #fff9}
  header span,p {font:13px var(--mono)}
  p,label {margin-top:12px;color:var(--gold)}
  footer {bottom:0;background:var(--metal);border-top:var(--rule);justify-content:flex-end}
  footer p {margin:0 auto 0 0;color:#ffbaa0}
  .inside {padding:18px 22px}
  .model {display:grid;grid-template-columns:repeat(7,minmax(0,1fr));align-items:end;gap:1%;position:relative;
    isolation:isolate;padding:12px 1.5% 18px;background:var(--wall);border:4px solid #171714;box-shadow:var(--bezel)}
  .model:before {content:'';position:absolute;inset:auto 0 0;height:24px;background:var(--floor);z-index:-1;
    box-shadow:inset 0 6px 6px #0003}
  .mini {height:137px;display:grid;gap:5%;padding:6%;background:var(--timber);box-shadow:var(--join),1px 5px 5px #0005}
  .mini div {background:repeating-linear-gradient(90deg,#282523 0 4%,#b5a283 4% 7%,#735448 7% 11%,#444 11% 18%);
    box-shadow:inset 0 4px 5px #000b}
  .mini.amp {height:110px;grid-template-rows:2fr 1fr 1fr auto}
  .amp div {background:var(--silver)}
  .amp div:first-child {background:var(--glass);border-block:3px solid #aeaaa2}
  .mini strong {display:grid;place-items:center;font:italic 600 13px Georgia,serif;color:#fff4d5;text-shadow:0 1px 2px black}
  .pair {display:grid;gap:6px}
  .pair button {height:74px;border:1px dashed #817764;background:#8b7b6620;display:grid;place-items:center;container-type:size}
  .pair button:last-child {align-items:end}
  .pair button:hover,.pair button[aria-pressed=true] {outline:2px solid #dc943e;outline-offset:-1px;background:#d18b352a}
  .plus {color:#b99961;align-self:center;font:24px var(--mono)}
  .sample {display:block;flex:none;aspect-ratio:var(--ratio);height:min(95cqh, 96cqw / var(--ratio), 72cqh * var(--scale))}
  .eyebrow {color:var(--gold);margin:18px 0 9px}
  .choices,.views,.options {display:grid;grid-template-columns:repeat(auto-fill,minmax(94px,1fr));gap:7px}
  .inside button {border-radius:2px;font:12px/1.26 var(--sans)}
  :is(.choices,.views,.options) button {background:#191b19;padding:6px;border:1px solid #0008;box-shadow:var(--bezel)}
  :is(.choices,.views,.options) button:is(:hover,[aria-pressed=true]):enabled {border-color:#e6bc75;color:var(--gold);background:#352f25}
  .choices button>span {height:55px;display:grid;place-items:end center;margin-bottom:6px;container-type:size}
  .views img {width:100%;height:46px;object-fit:cover;display:block;margin-bottom:4px}
  .finishes {display:grid;grid-template-columns:1fr 1fr;gap:18px}
  .options {grid-template-columns:repeat(3,1fr)}
  .options i {display:block;height:22px;margin-bottom:5px;box-shadow:inset 0 0 0 1px #0004}
  .options i[data-wall] {background:var(--wall);background-size:230px}
  .options i[data-floor] {background:var(--floor);background-size:260px}
  @media(max-width:700px){
    header,footer,.inside {padding:12px}
    header span {display:none}
    .finishes {grid-template-columns:1fr;gap:0}
    .model {grid-template-columns:1fr .73fr 1fr .73fr 1fr .73fr 1fr}
    .mini {height:94px}
    .mini strong {font:600 10px var(--sans);writing-mode:vertical-rl;transform:rotate(180deg);margin:auto}
    .mini:not(.amp) {grid-template-rows:1fr 1fr 1fr auto}
    .mini.amp {height:91px}
    .pair button {height:48px}
    .choices,.views {grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}
    .choices button>span {height:46px}
    .inside button {font-size:11px}
  }
</style>
