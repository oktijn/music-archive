<script lang="ts">
  import { variations, coverUrl, type Edition, type EditionPage } from '../music/metadata.ts';
  import type { ReleaseData } from '../music/release.ts';

  let {group, draft = $bindable(), editionFormat = $bindable()}: {
    group:string; draft:ReleaseData; editionFormat:ReleaseData['format']
  } = $props();
  let items = $state.raw<Edition[]>([]);
  let offset = $state<number | null>(0);
  let error = $state(false);
  let busy = $state(false);
  const choices = $derived(variations(items,draft.status === 'Owned' ? draft.format : null));

  async function load() {
    if (busy || offset === null) return;
    busy = true;
    error = false;
    try {
      const response = await fetch('/api/metadata?group=' + group + '&offset=' + offset);
      if (!response.ok) throw new Error();
      const page: EditionPage = await response.json();
      items = [...items,...page.editions];
      offset = page.next;
    } catch { error = true; }
    finally { busy = false; }
  }
  function select(edition?:Edition) {
    if (draft.status === 'Wishlist' && edition && edition.format !== draft.format) draft.format = null;
    editionFormat = edition?.format ?? null;
    draft.releaseId = edition?.releaseId ?? null;
    draft.editionYear = edition?.editionYear ?? null;
    draft.labels = edition?.labels ?? [];
    draft.artwork = edition?.front ? 'https://coverartarchive.org/release/' + edition.releaseId + '/front' : coverUrl(group);
  }
</script>

<details ontoggle={event => { if (event.currentTarget.open && offset === 0 && !error) load(); }}>
  <summary>{draft.releaseId ? 'Selected edition · ' + (draft.editionYear ?? 'MusicBrainz') : 'Compare album versions (optional)'}</summary>
  <p>Keep the album unless you recognize a specific MusicBrainz edition. One example per variation is shown.</p>
  <div class="versions">
    <button type="button" aria-pressed={!draft.releaseId} onclick={() => select()}>Album only</button>
    {#each choices as {edition,label} (edition.releaseId)}
      <button type="button" aria-pressed={draft.releaseId === edition.releaseId} onclick={() => select(edition)}>
        <strong>{label}</strong> {edition.description}
      </button>
    {/each}
  </div>
  {#if busy}<p role="status">Checking versions…</p>
  {:else if error}<p>Edition search unavailable. The album can still be saved.</p>
  {:else if offset !== 0 && !choices.length}<p>No distinct variations found in the editions checked.</p>{/if}
  {#if offset !== null && !busy}<button class="link" type="button" onclick={load}>{error ? 'Try again' : offset === 0 ? 'Check editions' : 'Check more editions'}</button>{/if}
</details>

<style>
  details {margin:16px 0;padding-block:12px;border-block:var(--rule);font-size:14px}
  summary {cursor:pointer;font-weight:600}
  p,.link {margin-block:9px;color:var(--muted)}
  .versions {max-height:190px;overflow:auto}
  .versions button {display:block;width:100%;padding:9px;text-align:left;border-bottom:var(--rule);font-size:13px}
  .versions button:hover {background:var(--recess)}
  .versions button[aria-pressed=true] {background:var(--glass);color:var(--gold)}
  strong {display:block}
</style>
