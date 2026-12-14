<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { decoration, decorations, floors, interiorImage, locations, views, walls, type Level } from '../../room/catalogue.ts';
  import {usernameIssue} from '../../room/credentials.ts';
  import Profile from './Profile.svelte';
  import { miniatures } from '../../room/miniatures.ts';
  import type {Setup as Preferences,Account} from '../../room/account.ts';
  import {baseboards,defaultTrim,type Module} from '../../room/modules.ts';
  import Modules from './Modules.svelte';
  import { compatible, ownedArtwork, type RoomConfig } from '../../room/configuration.ts';
  import type { Release } from '../../music/release.ts';
  import Decoration from './Decoration.svelte';

  let { config, profile, modules, records, save, close, busy, error, updated, refreshing, refresh }: {
    config:RoomConfig;profile:Account;modules:Module[];records:Release[];save:(preferences:Preferences)=>void;
    close:()=>void;busy:boolean;error:string;updated?:Date;refreshing:boolean;refresh:()=>void
  } = $props();

  const wish = $derived(records.find(r => !r.deletedAt && r.status === 'Wishlist'));
  const portraits = $derived(miniatures(wish?.id ?? ''));
  let account = $state(untrack(()=>structuredClone(profile)));
  let tab = $state(0);
  let reading = $state(false);
  let list=$state(untrack(()=>[...modules]));
  let dialog: HTMLDialogElement;
  let content:HTMLDivElement;
  let draft = $state(untrack(() => structuredClone(config)));
  const trim=$derived(draft.trim??defaultTrim(config.wall));
  const baseline=$derived({...config,trim:config.trim??defaultTrim(config.wall)});
  const proposed=$derived({config:{...draft,trim},profile:account,modules:list});
  const dirty=$derived(JSON.stringify({config:baseline,profile,modules})!==JSON.stringify(proposed));
  let index = $state(0);
  let level = $state<Level>('lower');
  const levels: Level[] = ['upper','lower'];
  const names = ['Home','Collection','Wishlist'];
  const selected = $derived(draft.positions[index][level]);
  const owned = $derived(records.filter(r => r.status === 'Owned' && !r.deletedAt && compatible(draft,index,'upper','album',r.id))
    .sort((a,b) => a.artist.localeCompare(b.artist) || a.title.localeCompare(b.title)));
  const currentAlbum = $derived(ownedArtwork(owned, selected?.releaseId) ?? owned[0]);
  const options = $derived(decorations.filter(d => d.category === 'album'
    ? level === 'upper' && owned.length : compatible(draft,index,level,d.id)));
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
  <header><h2 id="room-title">Settings</h2>
  </header>
  <div class="shell">
    <nav aria-label="Settings">
      {#each ['Account & Privacy','Surfaces','Furniture','Amplifier Modules'] as title,i}
        {#if i===1}<h3 class="eyebrow">Room customization</h3>{/if}
        <button aria-pressed={i===tab} onclick={()=>{tab=i;content.scrollTop=0}}>{title}</button>
      {/each}
    </nav>
  <div class="inside" inert={busy} bind:this={content}>
    {#if tab === 0}
      <Profile bind:profile={account} bind:reading />
    {:else if tab===3}
      <Modules bind:list/>
    {:else if tab===2}
    <div class="model" style:--skirt={baseboards[trim][2]} style:--edge={baseboards[trim][1]/6+'px'} data-wall={draft.wall} data-floor={draft.floor} role="group" aria-label="Room miniature">
      {#each draft.positions as pos,i}
        <div class="pair">
          {#each levels as side}
            {@const placed = pos[side]}
            {@const item = decoration(placed?.id)}
            {@const label = locations[i] + ' · ' + side + ' · ' + (item?.name ?? 'Empty')}
            <button class:occupied={item} title={label} aria-label={label} aria-pressed={i === index && side === level}
              onclick={() => {index = i; level = side}}>
              {#if item}
                <span class="sample" style:--ratio={item.ratio} style:--scale={item.scale}>
                  <Decoration {item} view={draft.view} open={draft.open} album={ownedArtwork(records, placed?.releaseId)} small />
                </span>
              {:else}<span class="plus">+</span>{/if}
            </button>
          {/each}
        </div>
        {#if i < 3}
          <img class="mini" src={portraits[i]} alt={names[i]} title={names[i]} width="118" height="138"/>
        {/if}
      {/each}
    </div>

    <div class="choices" role="group" aria-label={locations[index] + ' ' + level + ' decorations'}>
      <button aria-pressed={!selected} onclick={() => choose('')}><span>—</span>Empty</button>
      {#each options as item}
        <button aria-pressed={selected?.id === item.id} onclick={() => choose(item.id)}>
          <span>
            <span class="sample" style:--scale={item.scale} style:--ratio={item.ratio}>
              <Decoration {item} view={draft.view} open={draft.open} album={currentAlbum} small />
            </span>
          </span>
          {item.name}
        </button>
      {/each}
    </div>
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

    {:else}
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
    <h3 class="eyebrow">Baseboard</h3>
    <div class="options">
      {#each keys(baseboards) as id}
        {@const [label,h,paint]=baseboards[id]}
        <button aria-pressed={trim===id} onclick={()=>draft.trim=id}>
          <i style:background={paint} style:height={h/3+'px'}></i>{label}
        </button>
      {/each}
    </div>
    {/if}
  </div>
  </div>
  <footer>
    <div class="about">
      <span>Music Archive v0.7.1 · © 2026 Tijn. All rights reserved.</span>
      <span>{updated ? 'Checked ' + updated.toLocaleTimeString('en-GB') : 'Not checked'}
        <button class="link" disabled={busy || refreshing} onclick={refresh}>{refreshing ? 'Checking…' : 'Refresh database'}</button>
      </span>
    </div>
    {#if error}<p role="alert">{error}</p>{/if}
    <button class="btn" disabled={busy} onclick={close}>Cancel</button>
    <button class="hardware" disabled={busy || reading || !dirty || !!usernameIssue(account.username)} onclick={()=>save($state.snapshot(proposed))}>
      <span><i class="lamp" class:on={dirty}></i>{busy ? 'Saving…' : 'Save'}</span>
    </button>
  </footer>
</dialog>

<style>
  dialog {width:min(960px,96vw);max-width:100%;max-height:94dvh;padding:0;border:1px solid #676662;
    background:var(--metal);box-shadow:0 12px 40px #0008;color:var(--ivory);border-radius:5px}
  dialog::backdrop {background:#0d0e0cb8;backdrop-filter:blur(4px)}
  header,footer {display:flex;align-items:center;gap:12px;padding:14px 22px;position:sticky;z-index:2}
  header {top:0;background:var(--silver);color:#322f2c;justify-content:space-between}
  h2 {font:italic 600 24px Georgia,serif;text-shadow:0 1px #fff9}
  .shell{display:grid;grid-template-columns:196px minmax(0,1fr);height:min(64dvh,670px)}
  nav{padding:14px 10px;background:#151513;overflow:auto}
  nav h3{font-size:10px}
  nav button{padding:12px;color:#ddd9ce;font-weight:600;font-size:13px;width:100%;text-align:left}
  nav button[aria-pressed=true]{background:var(--silver);color:#242320;border-radius:2px}
  .inside{overflow:auto}
  .about {margin-right:auto;display:grid;gap:4px;font:11px/1.4 var(--mono);color:var(--muted)}
  .about button {margin-left:8px}
  p {font:13px var(--mono)}
  p,label {margin-top:12px;color:var(--gold)}
  footer {flex-wrap:wrap;bottom:0;background:var(--metal);border-top:var(--rule);justify-content:flex-end}
  footer p {margin:0 auto 0 0;color:#ffbaa0}
  .inside {padding:18px 22px}
  .model {display:grid;grid-template-columns:repeat(3,minmax(0,1fr) minmax(0,1.65fr)) minmax(0,1fr);align-items:end;gap:1%;position:relative;
    isolation:isolate;padding:12px 1.5% 18px;background:var(--wall);border:4px solid #171714;box-shadow:var(--bezel)}
  .model:after{content:'';position:absolute;inset:auto 0 24px;height:var(--edge);background:var(--skirt);z-index:-1}
  .model:before {content:'';position:absolute;inset:auto 0 0;height:24px;background:var(--floor);z-index:-1;
    box-shadow:inset 0 6px 6px #0003}
  .mini {width:100%;height:auto;max-height:144px;object-fit:contain;object-position:center bottom;filter:drop-shadow(1px 3px 3px #0006)}
  .choices {margin-top:16px}
  .pair {display:grid;gap:6px}
  .pair button {height:74px;border:1px dashed #fff8df;background:#15141182;box-shadow:0 0 0 1px #221f19;
    display:grid;place-items:center;container-type:size}
  .pair button:last-child {align-items:end}
  .pair button.occupied {border:1px solid #ebe4d6;background:#efe9dd66}
  .pair button:hover {box-shadow:0 0 0 2px #191915,inset 0 0 0 3px #ffefb8}
  .pair button[aria-pressed=true] {outline:3px solid #ffbc57;outline-offset:-2px;box-shadow:0 0 0 2px #442a0d;background:#99703999}
  .plus {color:#fff3d4;text-shadow:0 1px 4px #000;align-self:center;font:24px var(--mono)}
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
    header {flex-wrap:wrap}
    h2 {font-size:18px}
    .shell{display:flex;flex-direction:column;height:58dvh}
    nav{display:grid;grid-template-columns:1fr 1fr;padding:5px;flex:none}
    nav h3{display:none}
    nav button{font-size:12px;padding:7px}
    .about {width:100%;font-size:10px}
    .finishes {grid-template-columns:1fr;gap:0}
    .pair button {height:48px}
    .choices,.views {grid-template-columns:repeat(auto-fill,minmax(84px,1fr))}
    .choices button>span {height:46px}
    .inside button {font-size:11px}
  }
</style>
