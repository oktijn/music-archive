<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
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
        {#each ['Collection','Wishlist'] as section}
          <a class="btn" aria-current={!trash && title === section ? 'page' : undefined}
            href={'/' + section.toLowerCase()} onclick={() => trash = false}>
            <i class="lamp"></i>{section}
          </a>
        {/each}
      </nav>
      <button class="btn edit" aria-pressed={editing} onclick={toggle}>
        <i class="lamp"></i>{editing ? 'Exit edit mode' : 'Edit collection'}
      </button>
    </header>

    {#if editing}
      <div class="recording">
        <button class="btn" disabled={!records} onclick={() => open(null)}><Icon name="plus" />Add release</button>
        <strong><i></i> Edit mode</strong>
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
        <Home {records} {open} />
      {:else}
        {#key data.section}
          <Browser {title} records={records.filter(r => !r.deletedAt && r.status ===
            (data.section === 'wishlist' ? 'Wishlist' : 'Owned'))} {open} />
        {/key}
      {/if}
    </main>
    <footer>
      <span>© 2026 Tijn</span>
      <span>Music Archive v0.2</span>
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
  .receiver { width: min(1410px, 96%); margin: clamp(14px, 3.4vh, 48px) auto;
    border-radius: 8px; padding-inline: clamp(17px, 2.4vw, 36px);
    background: linear-gradient(90deg, #0007, #fff2 3px, transparent 10px 99%,#0007),var(--wood);
    box-shadow: inset 0 2px 2px #fff3, inset 0 -3px 4px #000b, 0 16px 34px #0009, 0 3px 5px #0009; }
  .panel { position: relative; background: var(--metal); box-shadow: 0 0 0 2px #0e0e0e, 0 0 8px 3px #000b; }
  header, footer, .recording, .sync, .brand, nav { display:flex; align-items:center; }
  header, footer { padding-inline: var(--inset); gap: var(--s6); position: relative;
    background: linear-gradient(#ffffff0c, #0002); box-shadow: inset 0 1px #fff3, inset 0 -1px #000; }
  header { min-height: 84px; border-bottom: 1px solid #0008; }
  header::before, header::after, footer::before, footer::after {
    content:''; position:absolute; width:8px; height:8px; border-radius:50%; left:10px;
    background: linear-gradient(125deg,#4a4b49 42%,#060707 42% 60%,#333 60%);
    box-shadow: 0 1px 1px #fff4,0 0 0 1px #151515,inset 0 1px 2px #000; }
  header::after, footer::after { left:auto; right:10px; transform:rotate(83deg); }
  .brand { gap: 12px; font-size: clamp(22px,2.1vw,30px); font-weight: 750; font-style: italic;
    text-shadow: 0 1px 2px #000; letter-spacing: -.055em; white-space: nowrap; }
  nav { padding: 4px; background:#141514; gap:4px; box-shadow: inset 0 2px 4px #000,0 1px #fff3;
    border-radius:5px; margin-left: clamp(5px,3vw,60px); }
  nav .btn { min-width: clamp(115px, 11vw, 156px); }
  .edit { margin-left: auto; }
  .editing .edit, .editing .edit .lamp { --lit: var(--red); }
  .editing .edit { color: #ff9382; }
  .recording { display:grid; grid-template-columns: 1fr auto 1fr; gap: 9px;
    padding: 12px var(--inset); background: #210f0e90; border-bottom: 1px solid #9a4240; }
  .recording .btn { justify-self: start; }
  .recording .btn:last-child { justify-self: end; }
  .recording strong { color: var(--red); font: bold 16px var(--mono); letter-spacing: .14em;
    text-transform: uppercase; text-shadow: 0 0 10px #f3322b99; }
  .recording i { display:inline-block; width:10px; height:10px; margin-right:4px;
    border-radius:50%; background:var(--red); box-shadow:0 0 10px #ff392f; }
  .editing .panel::after { content:''; position:absolute; pointer-events:none; inset:3px; z-index: 4;
    border: 1px solid #ea635996; box-shadow: 0 0 10px #ff342843, inset 0 0 10px #ff342826;
    --mark: linear-gradient(var(--red) 0 0);
    background: var(--mark) left top, var(--mark) right top, var(--mark) left bottom, var(--mark) right bottom,
      var(--mark) left top, var(--mark) right top, var(--mark) left bottom, var(--mark) right bottom;
    background-size: 30px 3px,30px 3px,30px 3px,30px 3px,3px 30px,3px 30px,3px 30px,3px 30px;
    background-repeat: no-repeat; }
  main { min-height: 380px; }
  footer { padding-block: 15px; color: var(--muted); font: 12px var(--mono); border-top: 1px solid #090909; }
  .sync { gap: 18px; margin-left:auto; }
  .sync .btn { font-size: 12px; min-height: 32px; }
  @media(max-width: 780px) {
    .receiver { width: 100%; padding-inline: 8px; margin:0 auto; border-radius: 0; }
    header, footer { flex-wrap: wrap; gap: 14px; padding-block: 16px; }
    header::after,header::before,footer::after,footer::before { display:none; }
    nav { width:100%; margin:0; order:3; }
    nav .btn { flex:1; }
    .brand { gap: 7px; }
    .brand img { width: 30px; height:30px; }
    footer, .sync { justify-content:space-between; }
    .sync { width:100%; margin:0; gap:7px; }
    .edit, .sync .btn { padding-inline: 8px; font-size:12px; }
    .recording { grid-template-columns: 1fr 1fr; }
    .recording strong { grid-row:1; grid-column:1/-1; text-align:center; }
  }
  @media(max-width:410px) { .brand {font-size:18px;} header {gap:8px;} .edit {font-size:11px;} }
</style>
