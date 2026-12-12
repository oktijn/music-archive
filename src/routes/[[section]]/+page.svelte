<script lang="ts">
  import { onMount } from 'svelte';
  import Lever from '#lib/components/Lever.svelte';
  import { afterNavigate, goto, onNavigate } from '$app/navigation';
  import type { PageProps } from './$types';
  import type { Release } from '#lib/music/release.ts';
  import Icon from '#lib/components/Icon.svelte';
  import Home from '#lib/components/Home.svelte';
  import Browser from '#lib/components/Browser.svelte';
  import Trash from '#lib/components/Trash.svelte';
  import ReleaseDialog from '#lib/components/ReleaseDialog.svelte';
  import { ArtworkCache, setArtwork } from '#lib/components/artwork.svelte.ts';
  import '../../style.css';

  let { data }: PageProps = $props();
  const covers = setArtwork(new ArtworkCache());
  const title = $derived(data.section[0].toUpperCase() + data.section.slice(1));
  let records = $state.raw<Release[]>();
  let updated = $state<Date>();
  let busy = $state(false);
  let error = $state('');
  let editing = $state(false);
  let trash = $state(false);
  let selected = $state.raw<Release | null | undefined>();
  let generation = 0;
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
      covers.versions = body.versions;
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

  onNavigate(navigation => {
    if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rooms = ['/','/collection','/wishlist'];
    const direction = rooms.indexOf(navigation.to?.url.pathname ?? '') - rooms.indexOf(location.pathname);
    if (!direction) return;
    document.documentElement.dataset.pan = direction > 0 ? 'right' : 'left';
    return new Promise<void>(resolve => {
      const transition = document.startViewTransition(async () => {
        resolve();
        await navigation.complete;
      });
      transition.finished.finally(() => delete document.documentElement.dataset.pan);
    });
  });
  afterNavigate(() => { close(); trash = false; });
  onMount(() => {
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
  <div class="panel">
    <header>
      <a class="brand" href="/" onclick={() => trash = false}>
        <img src="/record.svg" width="42" height="42" alt="" />Music Archive
      </a>
      <nav>
        <Lever options={['Collection','Wishlist']} label="bookcase" value={trash ? '' : title}
          change={v => { trash = false; goto('/' + v.toLowerCase()); }} />
      </nav>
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

    <main>
      {#if error}
        <div role="alert" class="notice">{error} {records ? 'Showing the last successful read.' : ''}
          <button class="link" disabled={busy} onclick={() => refresh(true)}>Retry</button>
        </div>
      {/if}
      {#if !records}
        {#if !error}<p class="empty" role="status">Reading your archive…</p>{/if}
      {:else if editing && trash}
        <Trash records={trashed} {open} />
      {:else if data.section === 'home'}
        <Home {records} refresh={() => refresh(true)} />
      {:else}
        {#key data.section}
          <Browser {title} records={records.filter(r => !r.deletedAt && r.status ===
            (data.section === 'wishlist' ? 'Wishlist' : 'Owned'))} {open} />
        {/key}
      {/if}
    </main>
    <footer>
      <span>© 2026 Tijn. All rights reserved.</span>
      <span>Music Archive v0.3</span>
      <div class="sync">
        <span aria-live="polite">{updated ? 'Last checked ' + updated.toLocaleTimeString('en-GB') : 'Not checked'}</span>
        <button class="btn" disabled={busy} onclick={() => refresh(true)}>
          <Icon name="refresh" size={14} /> {busy ? 'Checking…' : 'Refresh database'}
        </button>
      </div>
    </footer>
  </div>
</div>

{#if selected !== undefined && records}
  <ReleaseDialog original={selected} {records} {editing} initialStatus={data.section === 'wishlist' ? 'Wishlist' : 'Owned'}
    {close} {saved} />
{/if}

<style>
  .receiver {width:min(1440px,96%);margin:clamp(12px,2.4vh,30px) auto}
  header,footer,.sync,.brand {display:flex;align-items:center;gap:var(--s5)}
  header,footer {padding:14px var(--inset);background:var(--timber);box-shadow:var(--join),0 9px 18px #0007;
    border-radius:4px;position:relative}
  header {min-height:84px;display:grid;grid-template-columns:1fr auto 1fr}
  .brand {color:var(--gold);font:italic 600 clamp(21px,2.2vw,32px) Georgia,serif;gap:12px;
    letter-spacing:-.045em;text-shadow:0 2px 2px #190e06,0 -1px 1px #0f0903;white-space:nowrap;justify-self:start}
  .brand img {filter:sepia(.7) drop-shadow(0 1px 1px #080501)}
  .edit {justify-self:end}
  .editing .edit {--lit:var(--red);color:#ffb4a9}
  .recording {display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:12px var(--inset);
    background:var(--metal);box-shadow:var(--bezel);margin:0 6px}
  .recording .btn {justify-self:start;background:linear-gradient(#814d44,#522c27);color:#ffe0cd}
  .recording .btn:last-child {justify-self:end}
  strong {color:#ff7968;font:bold 16px var(--mono);letter-spacing:.14em;text-transform:uppercase;text-shadow:0 0 10px #f3322b99}
  strong .lamp {--lit:var(--red)}
  main {min-height:52vh;margin-block:clamp(22px,3.8vh,46px);view-transition-name:furniture}
  footer {font:12px var(--mono);color:#e0cfad;background-position:center,center 78%;text-shadow:0 1px 1px #110c07}
  .sync {margin-left:auto}
  .sync .btn {font-size:12px;min-height:32px}
  @media(max-width:900px){
    header {grid-template-columns:1fr auto;gap:10px}
    nav {grid-row:2;grid-column:1/-1;justify-self:center}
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
    .receiver {width:100%;margin:0}
    header {padding:12px}
    .recording .btn {padding:0 9px;font-size:12px}
    footer {font-size:10px}
  }
</style>
