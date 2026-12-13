<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { formats, releaseTypes, statuses, tags, type Release, type ReleaseData } from '../music/release.ts';
  import TagInput from './TagInput.svelte';
  import { coverUrl } from '../music/metadata.ts';
  import Artwork from './Artwork.svelte';
  import EditionPicker from './EditionPicker.svelte';

  let { draft = $bindable(), original, submit }: {
    draft: ReleaseData;
    original: Release | null;
    submit: () => void;
  } = $props();

  const isNew = $derived(!original);
  const preview = $derived(original && original.artwork === draft.artwork ? original : draft);
  let editionFormat = $state<ReleaseData['format']>(untrack(()=>draft.format));
  let labels = $state(untrack(()=>draft.labels.join('; ')));

  function setFormat(value:string) {
    draft.format = formats.find(f => f === value) ?? null;
    if (isNew && draft.releaseId && draft.groupId && draft.format !== editionFormat) {
      draft.releaseId = null;
      draft.labels = [];
      draft.editionYear = null;
      draft.artwork = coverUrl(draft.groupId);
    }
  }

  function number(input: HTMLInputElement) {
    return input.value === '' ? null : input.valueAsNumber;
  }

  onMount(() => {
    if (!isNew || !draft.groupId || draft.genres.length) return;
    const controller = new AbortController();
    const group = draft.groupId;
    fetch('/api/metadata?genres=' + group, { signal: controller.signal })
      .then(async response => {
        if (!response.ok) return;
        const genres: string[] = await response.json();
        if (group === draft.groupId && !draft.genres.length) draft.genres = genres;
      }).catch(() => { /* Optional metadata. Keep the form usable offline. */ });
    return () => controller.abort();
  });
</script>

<form id="release" onsubmit={event => { event.preventDefault(); submit(); }}>
  <div class="identity">
    <Artwork release={preview} size={250} />
    <div>
      {#if isNew && draft.groupId}
        <h3>{draft.title}</h3>
        <strong>{draft.artist}</strong>
      {:else}
      <label>Artist<input required maxlength="500" bind:value={draft.artist} /></label>
      <label>Title<input required maxlength="1000" bind:value={draft.title} /></label>
      {/if}
      {#if isNew}
        <p>{[draft.type,draft.year,draft.editionYear ? 'Edition ' + draft.editionYear : null,
          ...draft.labels,...draft.genres,...draft.styles].filter(Boolean).join(' · ') || 'Additional details can be completed later.'}</p>
      {/if}
    </div>
  </div>
  <div class="form-grid">
    {#if draft.status === 'Owned'}
    <label>Format
      <select required value={draft.format ?? ''}
        onchange={e => setFormat(e.currentTarget.value)}>
        <option value="">Select format</option>
        {#each formats as format}<option>{format}</option>{/each}
      </select>
    </label>
    {/if}
    {#if original}
    <label>Status
      <select bind:value={draft.status} onchange={() => draft.format = original?.status === 'Owned' ? original.format : null}>{#each statuses as status}<option>{status}</option>{/each}</select>
    </label>
    {/if}
    {#if draft.status === 'Owned'}
      <label>Acquisition date
        <input type="date" value={draft.acquired ?? ''} onchange={e => draft.acquired = e.currentTarget.value || null} />
      </label>
      <label>Estimated value (€)
        <input type="number" step="0.01" min="0" max="1000000000" placeholder="Unknown"
          value={draft.value} oninput={e => draft.value = number(e.currentTarget)} />
      </label>
    {/if}
    {#if original}
    <label>Release type
      <select bind:value={draft.type}>
        <option value={null}>Unknown</option>
        {#each releaseTypes as type}<option>{type}</option>{/each}
      </select>
    </label>
    {#each ['year', 'editionYear'] as key}
      {@const field = key === 'year' ? 'year' : 'editionYear'}
      <label>{field === 'year' ? 'Release year' : 'Edition year'}
        <input type="number" min="1000" max="9999" placeholder="Unknown"
          value={draft[field]} oninput={e => draft[field] = number(e.currentTarget)} />
      </label>
    {/each}
    {/if}
  </div>
  {#if isNew && draft.groupId}
    <div hidden={draft.status === 'Owned' && !draft.format}>
      <EditionPicker group={draft.groupId} bind:draft bind:editionFormat />
    </div>
  {/if}
  {#if original}
  <details open>
    <summary>Labels, genres, artwork and identifiers</summary>
    <p>Separate record labels with semicolons. New genres and styles must match MusicBrainz.</p>
    <div class="form-grid">
      <label class="wide">Labels<input bind:value={labels} oninput={e => draft.labels = tags(e.currentTarget.value)} /></label>
      <TagInput name="genres" label="Genres" group={original.groupId} bind:values={draft.genres}/>
      <TagInput name="styles" label="Styles" group={original.groupId} bind:values={draft.styles}/>
      <label>Discogs release ID
        <input inputmode="numeric" pattern="[0-9]+" value={draft.discogsId ?? ''}
          oninput={e => draft.discogsId = e.currentTarget.value.trim() || null} />
      </label>
      <label class="wide">Artwork URL
        <input type="url" pattern="https://.*" placeholder="https://" value={draft.artwork ?? ''}
          onchange={e => draft.artwork = e.currentTarget.value.trim() || null} />
      </label>
      <label>MusicBrainz group ID<input value={draft.groupId ?? ''} onchange={e => draft.groupId = e.currentTarget.value.trim() || null} /></label>
      <label>MusicBrainz release ID<input value={draft.releaseId ?? ''} onchange={e => draft.releaseId = e.currentTarget.value.trim() || null} /></label>
    </div>
  </details>
  {/if}
</form>

<style>
  .identity { display: grid; grid-template-columns: 130px minmax(0,1fr); gap: var(--s5);
    align-items: center; margin-bottom: var(--s4); }
  .identity > div { display: grid; gap: var(--s3); }
  .form-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--s3) var(--s4); }
  .wide { grid-column: 1/-1; }
  details { margin-top: var(--s5); padding-top: var(--s4); border-top: var(--rule); }
  summary { cursor: pointer; font-size: 14px; font-weight: 600; }
  p { font-size: 13px; color: var(--muted); margin: 10px 0; }
  @media(max-width: 540px) {
    .identity { grid-template-columns: 90px minmax(0,1fr); gap: 10px; }
    .form-grid { grid-template-columns: minmax(0,1fr); }
  }
</style>
