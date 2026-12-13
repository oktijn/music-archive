<script lang="ts">
  import { onMount } from 'svelte';
  import { wishlistFormats } from '#lib/music/formats.ts';
  import { setFormats } from '#lib/components/formats.ts';
  import Arrows from '#lib/components/room/Arrows.svelte';
  import Settings from '#lib/components/room/Settings.svelte';
  import { defaultRoom, visibleRoom, type RoomConfig, type RoomSnapshot } from '#lib/room/configuration.ts';
  import { afterNavigate } from '$app/navigation';
  import type { PageProps } from './$types';
  import type { Release } from '#lib/music/release.ts';
  import Icon from '#lib/components/Icon.svelte';
  import Room from '#lib/components/room/Room.svelte';
  import Trash from '#lib/components/Trash.svelte';
  import ReleaseDialog from '#lib/components/ReleaseDialog.svelte';
  import { ArtworkCache, setArtwork } from '#lib/components/artwork.svelte.ts';
  import '../../style.css';

  let { data }: PageProps = $props();
  const covers = setArtwork(new ArtworkCache());
  const title = $derived(data.section[0].toUpperCase() + data.section.slice(1));
  let records = $state.raw<Release[]>();
  const formats = $derived(wishlistFormats(records ?? []));
  setFormats(() => formats);
  let updated = $state<Date>();
  let busy = $state(false);
  let error = $state('');
  let editing = $state(false);
  let trash = $state(false);
  let selected = $state.raw<Release | null | undefined>();
  let generation = 0;
  let stored = $state.raw<RoomSnapshot>({config:defaultRoom(),revision:''});
  let configuring = $state(false);
  let savingRoom = $state(false);
  let roomError = $state('');
  const config = $derived(visibleRoom(stored.config,records ?? []));

  async function roomRequest(next?: RoomConfig) {
    if (savingRoom) return;
    savingRoom = true;
    roomError = '';
    try {
      const response = await fetch('/api/room',next ? {
        method:'PUT', headers:{'Content-Type':'application/json','If-Match':stored.revision},body:JSON.stringify(next)
      } : {});
      const body = await response.json();
      if (!response.ok) { roomError = body.message || 'Check room storage.'; return; }
      stored = body;
      configuring = false;
    } catch { roomError = 'Could not reach room storage. Check the server and try again.'; }
    finally { savingRoom = false; }
  }
  const trashed = $derived(records?.filter(r => r.deletedAt) ?? []);

  async function refresh(force = false) {
    const current = ++generation;
    busy = true;
    try {
      const response = await fetch('/api/library' + (force ? '?refresh=1' : ''));
      const body = await response.json();
      if (current !== generation) return;
      if (!response.ok) {
        error = body.message || 'Archive unavailable.';
        return;
      }
      if (JSON.stringify(covers.versions) !== JSON.stringify(body.versions)) covers.versions = body.versions;
      if (JSON.stringify(records) !== JSON.stringify(body.records)) records = body.records;
      updated = new Date(body.checkedAt);
      error = '';
    } catch {
      error = 'Cannot reach the archive. Check the local server and try again.';
    } finally {
      if (current === generation) busy = false;
    }
  }

  function open(record: Release | null) { selected = record; }
  function close() { selected = undefined; }
  function saved() { close(); refresh(); }
  function toggle() { editing = !editing; trash = false; }

  afterNavigate(() => { close(); trash = false; configuring = false; });
  onMount(() => {
    roomRequest();
    refresh();
    const updateIfDue = () => {
      if (!busy && !document.hidden && Date.now() - (updated?.getTime() ?? 0) >= 30_000) refresh();
    };
    const timer = setInterval(updateIfDue, 60_000);
    window.addEventListener('focus', updateIfDue);
    return () => { clearInterval(timer); window.removeEventListener('focus', updateIfDue); };
  });
</script>

<svelte:head><title>{trash ? 'Trash' : title} · Music Archive</title></svelte:head>

<div class="receiver" class:editing>
  <div class="panel" data-wall={config.wall} data-floor={config.floor}>
    <header>
      <div class="brand"><img src="/record.svg" width="42" height="42" alt="" />Music Archive</div>
      <button class="hardware settings" disabled={!records || !stored.revision || savingRoom}
        onclick={() => configuring = true}><span>Settings</span></button>
      <button class="btn edit" aria-pressed={editing} onclick={toggle}>
        <i class="lamp"></i>{editing ? 'Exit edit mode' : 'Edit collection'}
      </button>
    </header>

    {#if editing}
      <div class="recording">
        <button class="btn" disabled={!records} onclick={() => open(null)}><Icon name="plus" />Add release</button>
        <strong><i class="lamp on"></i> Edit mode</strong>
        <button class="btn" aria-pressed={trash} onclick={() => trash = !trash}>
          <Icon name="trash" /> {trash ? 'Back to archive' : 'Trash (' + trashed.length + ')'}
        </button>
      </div>
    {/if}

    {#if !trash}<Arrows section={data.section} />{/if}
    <main>
      {#if roomError && !configuring}
        <div role="alert" class="notice">{roomError} <button class="link" onclick={() => roomRequest()}>Reload room</button></div>
      {/if}
      {#if error}
        <div role="alert" class="notice">{error} {records ? 'Showing the last successful read.' : ''}
          <button class="link" disabled={busy} onclick={() => refresh(true)}>Retry</button>
        </div>
      {/if}
      {#if !records}
        {#if !error}<p class="empty" role="status">Reading your archive…</p>{/if}
      {:else if editing && trash}
        <Trash records={trashed} {open} />
      {:else}
        <Room section={data.section} {records} {open} refresh={() => refresh(true)}
          {config} busy={savingRoom || !stored.revision} toggle={() => roomRequest({...config,open:!config.open})} />
      {/if}
    </main>
    <footer>
      <span>© 2026 Tijn. All rights reserved.</span>
      <span>Music Archive v0.5</span>
      <div class="sync">
        <span aria-live="polite">{updated ? 'Last checked ' + updated.toLocaleTimeString('en-GB') : 'Not checked'}</span>
        <button class="btn" disabled={busy} onclick={() => refresh(true)}>
          <Icon name="refresh" size={14} /> {busy ? 'Checking…' : 'Refresh database'}
        </button>
      </div>
    </footer>
  </div>
</div>

{#if configuring && records}
  <Settings {config} {records} save={roomRequest} error={roomError} busy={savingRoom}
    close={() => {configuring = false;roomError = ''}} />
{/if}
{#if selected !== undefined && records}
  <ReleaseDialog original={selected} {records} {editing} initialStatus={data.section === 'wishlist' ? 'Wishlist' : 'Owned'}
    {close} {saved} />
{/if}

<style>
  .receiver {--rail:80px;--base:86px}
  .panel {position:relative;isolation:isolate;background:var(--wall);overflow-x:clip}
  .panel:before {content:'';position:absolute;bottom:0;inset-inline:-50%;height:calc(var(--base) + 240px);
    transform-origin:bottom;transform:perspective(460px) rotateX(38deg);
    background:var(--floor);z-index:-1}
  .settings {justify-self:end}
  header,footer,.sync,.brand {display:flex;align-items:center;gap:var(--s5)}
  header,footer {padding:12px max(3vw,calc((100vw - 1380px)/2));position:relative}
  header {min-height:var(--rail);background:var(--silver);display:grid;grid-template-columns:1fr auto auto;
    box-shadow:inset 0 2px 2px #fff9,inset 0 -3px 4px #09090885,0 5px 16px #0008;z-index:2}
  .brand {color:#302f2b;font:italic 600 clamp(21px,2.2vw,32px) Georgia,serif;gap:12px;letter-spacing:-.045em;
    text-shadow:0 1px 1px #fffd;white-space:nowrap;justify-self:start}
  .brand img {filter:grayscale(1) contrast(1.3)}
  .edit {justify-self:end}
  .editing .edit {--lit:var(--red);color:#ffb4a9}
  .recording {display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:12px var(--inset);
    background:var(--metal);box-shadow:var(--bezel);margin:0 6px}
  .recording .btn {justify-self:start;background:linear-gradient(#814d44,#522c27);color:#ffe0cd}
  .recording .btn:last-child {justify-self:end}
  strong {color:#ff7968;font:bold 16px var(--mono);letter-spacing:.14em;text-transform:uppercase;text-shadow:0 0 10px #f3322b99}
  strong .lamp {--lit:var(--red)}
  main:has(> :global(section)),main:has(.empty) {background:var(--wall)}
  main {min-height:calc(100svh - var(--rail) - var(--base))}
  main > :global(section) {margin:24px auto;width:min(94%,1220px)}
  footer {font:12px var(--mono);color:#e6e1d6;text-shadow:0 1px 2px #080806;min-height:var(--base);
    background:linear-gradient(transparent,#1212117a)}
  .sync {margin-left:auto}
  .sync .btn {font-size:12px;min-height:32px}
  @media(max-width:900px){
    .receiver {--rail:124px;--base:108px}
    header {min-height:74px;gap:8px}
    footer {flex-wrap:wrap;justify-content:space-between;gap:12px}
    .sync {width:100%;justify-content:space-between;gap:6px}
    .brand img {width:32px;height:32px}
    .edit,.sync .btn {padding-inline:8px;font-size:12px}
    .recording {grid-template-columns:1fr 1fr;gap:9px}
    strong {grid-row:1;grid-column:1/-1;text-align:center}
  }
  @media(max-width:510px) {
    .brand {gap:6px;font-size:19px}
    .brand img {width:25px;height:25px}
    header {padding:10px;grid-template-columns:1fr 1fr}
    .brand {grid-column:1/-1;justify-self:center}
    .edit {justify-self:start}
    .receiver {--rail:144px}
    .recording .btn {padding:0 9px;font-size:12px}
    footer {font-size:10px}
  }
</style>
