<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { glide } from './glide.ts';
  import { blankRelease, type Release, type ReleaseData } from '../music/release.ts';
  import type { Album } from '../music/metadata.ts';
  import { matches } from '../music/matching.ts';
  import type { Command } from '../server/validation.ts';
  import AlbumSearch from './AlbumSearch.svelte';
  import ReleaseDetails from './ReleaseDetails.svelte';
  import ReleaseForm from './ReleaseForm.svelte';
  import CoverUpload from './CoverUpload.svelte';
  import Icon from './Icon.svelte';

  let { original, records, editing, initialStatus, close, saved }: {
    original: Release | null;
    records: Release[];
    editing: boolean;
    initialStatus: ReleaseData['status'];
    close: () => void;
    saved: () => void;
  } = $props();

  const titles = {
    cover: 'Upload cover', search: 'Add release', details: 'Release details', edit: 'Edit release', create: 'Add release',
    duplicates: 'Possible duplicates', trash: 'Move to trash?', delete: 'Delete permanently?'
  };
  type Step = keyof typeof titles;
  let step = $state<Step>(untrack(() => original ? 'details' : 'search'));
  let draft = $state<ReleaseData>(untrack(() => blankRelease(initialStatus)));
  let duplicates = $state.raw<Release[]>([]);
  let busy = $state(false);
  let error = $state('');
  let dialog: HTMLDialogElement;
  let reverse: (() => void) | null = null;
  function dismiss() {
    if (busy) return;
    if (step === 'details' && reverse) reverse();
    else close();
  }

  onMount(() => {
    const source = Array.from(document.querySelectorAll<HTMLElement>('[data-preview]'))
      .find(el => el.dataset.preview === original?.id);
    const origin = source?.getBoundingClientRect();
    dialog.showModal();
    const target = dialog.querySelector<HTMLElement>('[data-cover]');
    let opening: Animation | undefined;
    let leaving = false;
    if (source && origin && target && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      opening = glide(dialog, target, origin, false);
      reverse = () => {
        if (leaving) return;
        if (!source.isConnected || !target.isConnected) return close();
        leaving = true;
        opening?.cancel();
        dialog.classList.add('leaving');
        const exit = glide(dialog, target, source.getBoundingClientRect(), true);
        exit.finished.then(close,close);
      };
    }
    return () => { opening?.cancel(); dialog.close(); };
  });

  function change(next: Step) {
    step = next;
    error = '';
    dialog.scrollTop = 0;
  }

  function edit(acquired = false) {
    if (!original) return;
    const { id, deletedAt, ...data } = original;
    draft = structuredClone(data);
    if (acquired) { draft.status = 'Owned'; draft.format = null; }
    change('edit');
  }

  function destination(status: ReleaseData['status']) {
    if (draft.status === status) return;
    draft.status = status;
    if (step === 'duplicates') change('create');
  }

  function choose(album?: Album) {
    draft = blankRelease(draft.status);
    if (album) {
      const { description, ...metadata } = album;
      Object.assign(draft, metadata);
    }
    change('create');
  }

  function submit() {
    if (busy) return;
    if (original && draft.status === 'Wishlist') draft.format = original.format;
    if (original) return save({ action: 'edit', original, data: draft });
    if (draft.status === 'Wishlist') draft.format = null;
    duplicates = matches(draft, records).map(m => m.record);
    if (duplicates.length) change('duplicates');
    else save({ action: 'add', data: draft });
  }

  async function save(command: Command) {
    if (busy) return;
    busy = true;
    error = '';
    try {
      const response = await fetch('/api/library', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command)
      });
      if (!response.ok) {
        const problem = await response.json();
        if (problem.duplicates) {
          duplicates = problem.duplicates;
          change('duplicates');
        } else error = problem.message || 'Save failed. Review your input and try again.';
        return;
      }
      saved();
    } catch {
      error = 'Could not verify the write. Your input is still here. Check the archive before retrying.';
    } finally {
      busy = false;
    }
  }
</script>

<dialog bind:this={dialog} class:detail={step === 'details'} class:editing={editing}
  onpointerdown={e => {
    if (e.target !== dialog || busy || step === 'edit' || step === 'create' || step === 'duplicates') return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) dismiss();
  }} aria-labelledby="modal-heading" oncancel={e => { e.preventDefault(); dismiss(); }}>
  <div class="top">
    {#if step !== 'details'}<h2 id="modal-heading">{titles[step]}</h2>{/if}
    {#if !original}
      <div class="destination" role="group" aria-label="Add to">
        <button class="hardware" disabled={busy} aria-pressed={draft.status === 'Owned'} onclick={() => destination('Owned')}><span><i class="lamp"></i>Collection</span></button>
        <button class="hardware" disabled={busy} aria-pressed={draft.status === 'Wishlist'} onclick={() => destination('Wishlist')}><span><i class="lamp"></i>Wishlist</span></button>
      </div>
    {/if}
    <button class="sr-only" disabled={busy} onclick={dismiss}>Close dialog</button>
  </div>
  <div class="body" inert={busy}>
    {#if !original}
      <div hidden={step !== 'search'}><AlbumSearch {choose} /></div>
    {/if}
    {#if step === 'details' && original}
      <ReleaseDetails release={original} upload={() => change('cover')} />
    {:else if step === 'cover' && original}
      <CoverUpload id={original.id} bind:busy done={() => change('details')} />
    {:else if step === 'edit' || step === 'create'}
      <ReleaseForm bind:draft {original} {submit} />
    {:else if step === 'duplicates'}
      <p>These releases may match <strong>{draft.title}</strong>. You can keep a separate copy for a different format or edition.</p>
      {#each matches(draft, duplicates) as { record, reason }}
        <div class="match">
          <div>
            <strong>{record.artist} — {record.title}</strong>
            <p>{[record.status, record.format, record.editionYear ?? record.year, reason].filter(Boolean).join(' · ')}</p>
          </div>
          {#if draft.status === 'Owned' && record.status === 'Wishlist'}
            <button class="btn primary" onclick={() => save({ action: 'add', data: draft, convert: record })}>
              Acquire wishlist entry
            </button>
          {/if}
        </div>
      {/each}
    {:else if original}
      <strong>{original.artist} — {original.title}</strong>
      <p>{step === 'delete' ? 'This removes the release immediately and cannot be undone.'
        : 'You can restore this release from Trash for 30 days.'}</p>
    {/if}
  </div>
  {#if error}<p class="notice" role="alert">{error}</p>{/if}
  {#if (editing && step !== 'search') || step === 'cover'}
    <div class="actions" inert={busy}>
      {#if busy}
        <span role="status">Saving…</span>
      {:else if step === 'details' && original}
        {#if original.deletedAt}
          <button class="link destructive" onclick={() => change('delete')}>Delete permanently</button>
          <button class="btn primary push" onclick={() => original && save({ action: 'restore', original })}>Restore</button>
        {:else}
          <button class="link destructive" onclick={() => change('trash')}><Icon name="trash" /> Move to trash</button>
          <button class="btn push" onclick={() => edit()}>Edit</button>
          {#if original.status === 'Wishlist'}
            <button class="btn primary" onclick={() => edit(true)}>Mark as owned</button>
          {/if}
        {/if}
      {:else if step === 'edit' || step === 'create'}
        <button class="link" onclick={() => change(original ? 'details' : 'search')}>{original ? 'Cancel' : 'Back to search'}</button>
        <button class="btn primary push" form="release" type="submit">{original ? 'Save changes' : 'Save release'}</button>
      {:else if step === 'cover'}
        <button class="link" onclick={() => change('details')}>Cancel</button>
      {:else if step === 'duplicates'}
        <button class="link" onclick={() => change('create')}>Back to details</button>
        <button class="btn push" onclick={() => save({ action: 'add', data: draft, confirmed: duplicates.map(r => r.id) })}>
          Add separate copy
        </button>
      {:else if original}
        <button class="link" onclick={() => change('details')}>Cancel</button>
        {#if step === 'delete'}
          <button class="btn danger push" onclick={() => original && save({ action: 'delete', original, confirmed: true })}>Delete permanently</button>
        {:else}
          <button class="btn danger push" onclick={() => original && save({ action: 'trash', original })}>Move to trash</button>
        {/if}
      {/if}
    </div>
  {/if}
</dialog>

<style>
  dialog { --pad: var(--s6); width: min(94vw, 710px); max-width: 100vw; max-height: 92dvh;
    padding: 0; color: var(--ink); background: var(--metal); border: 1px solid #686863; border-radius: 5px; }
  dialog::backdrop {background:rgb(2 3 3 / 77%);backdrop-filter:blur(7px);animation:smoke .32s ease}
  dialog:global(.leaving)::backdrop {animation:smoke .24s reverse both}
  @keyframes smoke {from {background:transparent;backdrop-filter:blur(0)}}
  .detail:not(.leaving) {animation:light .3s ease}
  @keyframes light {from {background-color:transparent;border-color:transparent}}
  dialog:global(.leaving) {background:transparent;border-color:transparent}
  dialog:global(.leaving) .body,dialog:global(.leaving) .actions {visibility:hidden}
  dialog.detail {width:min(94vw,880px);height:min(810px,92dvh);scrollbar-gutter:stable}
  dialog.editing { border-color: #b24940; }
  .detail .top { position:absolute; top:10px; right:6px; background:none; padding:0; border:0; }
  .top, .actions, .match { display: flex; align-items: center; justify-content: space-between;
    gap: 12px; flex-wrap: wrap; }
  .top, .actions { position: sticky; z-index: 1; background: var(--paper); padding: 14px var(--pad); }
  .top { top: 0; border-bottom: var(--rule); }
  .destination {display:flex;gap:8px;flex-wrap:wrap}
  .destination button[aria-pressed=true] .lamp {background:#e7841a}
  .top {z-index:3}
  .body { padding: var(--pad); overflow-wrap: anywhere; }
  .actions { bottom: 0; border-top: var(--rule); }
  .destructive { color: #ff998b; }
  .match { border-top: var(--rule); padding: 16px 0; margin-top: 16px; }
  .match p { color: var(--muted); font-size: 13px; margin-top: 5px; }
  .notice { margin-inline: var(--pad); }
  @media(max-width: 580px) {
    dialog { --pad: 14px; max-height: 96dvh; }
    .actions { gap: 9px; }
    .actions .btn { padding-inline: 9px; font-size: 13px; }
  }
</style>
