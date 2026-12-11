<script lang="ts">
  import { onMount } from 'svelte';
  import type { Edition, EditionPage } from '../music/metadata.ts';
  import type { ReleaseData } from '../music/release.ts';

  let { group, draft = $bindable(), onlabels }: {
    group: string;
    draft: ReleaseData;
    onlabels: (labels: string[]) => void;
  } = $props();

  let items = $state.raw<Edition[]>([]);
  let offset = $state<number | null>(0);
  let error = $state(false);
  let busy = $state(false);
  let search = $state('');
  const filtered = $derived(items.filter(item => item.description.toLowerCase().includes(search.toLowerCase())));

  async function load() {
    if (busy || offset === null) return;
    busy = true;
    error = false;
    try {
      const response = await fetch('/api/metadata?group=' + group + '&offset=' + offset);
      if (!response.ok) throw new Error();
      const page: EditionPage = await response.json();
      items = [...items, ...page.editions];
      offset = page.next;
    } catch {
      error = true;
    } finally {
      busy = false;
    }
  }

  function select(edition: Edition | undefined) {
    draft.releaseId = edition?.releaseId ?? null;
    draft.editionYear = edition?.editionYear ?? null;
    draft.format = edition?.format ?? null;
    onlabels(edition?.labels ?? []);
  }

  onMount(() => { load(); });
</script>

<details>
  <summary>Specific edition {draft.releaseId ? 'selected' : '(optional)'}</summary>
  {#if items.length}
    <input type="search" aria-label="Filter editions" placeholder="Country, year, format, label or catalogue no."
      bind:value={search} />
    <div class="editions">
      <button type="button" aria-pressed={!draft.releaseId} onclick={() => select(undefined)}>No specific edition</button>
      {#each filtered as edition (edition.releaseId)}
        <button type="button" aria-pressed={draft.releaseId === edition.releaseId}
          onclick={() => select(edition)}>{edition.description}</button>
      {:else}
        <p>No editions match this filter.</p>
      {/each}
    </div>
  {/if}
  {#if busy}
    <p role="status">Loading editions…</p>
  {:else if error}
    <p>Edition search unavailable. You can still add the details below.</p>
  {:else if !items.length}
    <p>No physical editions found on this page.</p>
  {/if}
  {#if offset !== null && !busy}<button class="link" type="button" onclick={load}>{error ? 'Try again' : 'Load more editions'}</button>{/if}
</details>

<style>
  details { margin-bottom: var(--s4); padding-block: 10px; border-block: var(--rule); font-size: 14px; }
  summary { cursor: pointer; font-weight: 600; }
  input, p, .link { margin-block: 10px; }
  .editions { max-height: 170px; overflow-y: auto; }
  .editions button { display: block; width: 100%; padding: 8px; text-align: left; font-size: 13px; }
  .editions button:hover { background: var(--recess); }
  .editions button[aria-pressed=true] { color: white; background: var(--ink); }
</style>
