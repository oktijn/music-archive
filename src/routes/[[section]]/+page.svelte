<script lang="ts">
  import { onMount } from 'svelte';
  import { afterNavigate } from '$app/navigation';
  import type { PageProps } from './$types';
  import type { Release } from '#lib/music/release.ts';
  import Icon from '#lib/components/Icon.svelte';
  import Home from '#lib/components/Home.svelte';
  import Browser from '#lib/components/Browser.svelte';
  import ReleaseDialog from '#lib/components/ReleaseDialog.svelte';
  import '../../style.css';

  let { data }: PageProps = $props();
  const links = ['Home', 'Collection', 'Wishlist', 'Trash'];
  const title = $derived(data.section[0].toUpperCase() + data.section.slice(1));
  let records = $state.raw<Release[]>();
  let updated = $state<Date>();
  let busy = $state(false);
  let error = $state('');
  let selected = $state.raw<Release | null>(null);
  let showing = $state(false);
  let message = $state('');
  let search: HTMLInputElement;
  let generation = 0;

  async function refresh() {
    const current = ++generation;
    busy = true;
    try {
      const response = await fetch('/api/library');
      const body = await response.json();
      if (current !== generation) return;
      if (!response.ok) {
        error = body.message || 'Archive unavailable.';
        return;
      }
      records = body;
      updated = new Date();
      error = '';
    } catch {
      error = 'Cannot reach the archive. Check the local server and try again.';
    } finally {
      if (current === generation) busy = false;
    }
  }

  function open(record: Release | null) {
    message = '';
    selected = record;
    showing = true;
  }

  function saved(result: string) {
    showing = false;
    message = result;
    refresh();
  }

  function shortcut(event: KeyboardEvent) {
    if (showing || event.key !== '/' || event.ctrlKey || event.metaKey ||
        event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
    event.preventDefault();
    search.focus();
  }

  afterNavigate(() => { showing = false; if (search) search.value = ''; });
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

<svelte:head><title>{title} · Music Archive</title></svelte:head>
<svelte:window onkeydown={shortcut} />

<header>
  <div class="wrap masthead">
    <a class="brand" href="/"><img src="/record.svg" width="38" height="38" alt="" />Music Archive</a>
    <nav>
      {#each links as name}
        <a aria-current={title === name ? 'page' : undefined} href={name === 'Home' ? '/' : '/' + name.toLowerCase()}>{name}</a>
      {/each}
    </nav>
    <form class="search global" action="/search" role="search">
      <Icon name="search" />
      <input type="search" name="q" bind:this={search} aria-label="Search archive" placeholder="Search archive…" />
      <kbd>/</kbd>
    </form>
    <button class="btn primary add" onclick={() => open(null)} disabled={!records}><Icon name="plus" />Add release</button>
  </div>
</header>

<main class="wrap">
  {#if message}
    <div role="status" class="notice">{message} <button class="link" onclick={() => message = ''}>Dismiss</button></div>
  {/if}
  {#if error}
    <div role="alert" class="notice">{error} {records ? 'Showing the last successful read.' : ''}
      <button class="link" disabled={busy} onclick={refresh}>Retry</button>
    </div>
  {/if}
  {#if !records}
    {#if busy}<p class="empty" role="status">Reading your archive…</p>{/if}
  {:else if data.section === 'home'}
    <Home {records} {open} />
  {:else}
    {#key JSON.stringify(data)}
      <Browser {records} section={data.section} initial={data.term} decade={data.decade} {open} />
    {/key}
  {/if}
</main>

{#if showing && records}
  <ReleaseDialog original={selected} {records} initialStatus={data.section === 'wishlist' ? 'Wishlist' : 'Owned'}
    close={() => showing = false} {saved} />
{/if}

<footer class="wrap">
  <span>Music Archive <span class="version">v0.1</span></span>
  <span>Metadata by <a href="https://musicbrainz.org/">MusicBrainz</a> · Covers via <a href="https://coverartarchive.org/">Cover Art Archive</a></span>
  <button class="link" disabled={busy} onclick={refresh}>
    <Icon name="refresh" size={14} /> {busy ? 'Checking…' : updated ? 'Checked ' + updated.toLocaleTimeString('en-GB') : 'Retry'}
  </button>
</footer>

<style>
  header { background: var(--surface); border-bottom: 1px solid var(--ink); }
  .masthead, nav, .brand, nav a, footer { display: flex; align-items: center; }
  .masthead { gap: var(--s4); min-height: 76px; }
  .brand { gap: 10px; white-space: nowrap; font-size: 24px; font-weight: 750; letter-spacing: -.055em; }
  nav { align-self: stretch; margin-left: clamp(10px, 2.6vw, 42px); gap: clamp(18px, 2vw, 34px); }
  nav a { height: 100%; font-size: 15px; font-weight: 550; position: relative; }
  nav a[aria-current] { font-weight: 700; }
  nav a:hover { color: var(--accent-text); }
  nav a[aria-current]::after { content: ''; position: absolute; bottom: -1px; left: 0; width: 100%; height: 4px; background: var(--accent); }
  .global { margin-left: auto; width: clamp(185px, 19vw, 292px); }
  kbd { padding: 1px 5px; border: var(--rule); font: 12px var(--mono); color: var(--muted); }
  main { padding-block: 32px; min-height: 70vh; }
  footer { justify-content: space-between; gap: var(--s4); padding-block: 20px; border-top: var(--rule);
    font-size: 12px; color: var(--muted); flex-wrap: wrap; }
  footer a { text-decoration: underline; }
  .version { font-family: var(--mono); }
  @media(max-width: 1030px) {
    .masthead { min-height: 0; flex-wrap: wrap; gap: 0 var(--s4); padding-top: 16px; }
    nav { order: 4; width: 100%; height: 52px; margin: 0; gap: var(--s6); }
    .global { width: min(32vw, 300px); }
    main { padding-block: 24px; }
  }
  @media(max-width: 650px) {
    .global { width: 36px; border: 0; padding: 0; justify-content: center; background: transparent; position: relative; }
    .global input { position: absolute; inset: 0; height: 100%; opacity: 0; cursor: pointer; }
    .global:focus-within { width: 100%; position: absolute; top: 0; left: 0; height: 65px; padding: var(--s4);
      z-index: 1; background: var(--surface); }
    .global:focus-within input { position: static; opacity: 1; }
    kbd { display: none; }
    .brand { font-size: 20px; gap: 6px; }
    .brand img { width: 30px; height: 30px; }
    .masthead { column-gap: 4px; }
    .add { padding-inline: 9px; font-size: 13px; gap: 4px; }
    nav { gap: 0; justify-content: space-between; }
    nav a { font-size: 14px; }
    main { padding-block: 18px; }
  }
  @media(max-width: 370px) { .brand { font-size: 17px; } .brand img { width: 23px; } }
</style>
