<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { formats, releaseTypes, statuses, tags, type ReleaseData } from '../music/release.ts';
  import Artwork from './Artwork.svelte';
  import EditionPicker from './EditionPicker.svelte';

  let { draft = $bindable(), isNew, submit }: {
    draft: ReleaseData;
    isNew: boolean;
    submit: () => void;
  } = $props();

  const tagKeys = ['labels', 'genres', 'styles'] as const;
  const text = $state(untrack(() => ({
    labels: draft.labels.join('; '), genres: draft.genres.join('; '), styles: draft.styles.join('; ')
  })));

  function updateTags(key: typeof tagKeys[number], value: string) {
    text[key] = value;
    draft[key] = tags(value);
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
        if (group === draft.groupId && !text.genres) updateTags('genres', genres.join('; '));
      }).catch(() => { /* Optional metadata. Keep the form usable offline. */ });
    return () => controller.abort();
  });
</script>

<form id="release" onsubmit={event => { event.preventDefault(); submit(); }}>
  <div class="identity">
    <Artwork release={draft} size={250} />
    <div>
      <label>Artist<input required maxlength="500" bind:value={draft.artist} /></label>
      <label>Title<input required maxlength="1000" bind:value={draft.title} /></label>
    </div>
  </div>
  {#if isNew && draft.groupId}
    <EditionPicker group={draft.groupId} bind:draft onlabels={labels => updateTags('labels', labels.join('; '))} />
  {/if}
  <div class="form-grid">
    <label>Format
      <select required value={draft.format ?? ''}
        onchange={e => draft.format = formats.find(f => f === e.currentTarget.value) ?? null}>
        <option value="">Select format</option>
        {#each formats as format}<option>{format}</option>{/each}
      </select>
    </label>
    <label>Status
      <select bind:value={draft.status}>{#each statuses as status}<option>{status}</option>{/each}</select>
    </label>
    {#if draft.status === 'Owned'}
      <label>Acquisition date
        <input type="date" value={draft.acquired ?? ''} onchange={e => draft.acquired = e.currentTarget.value || null} />
      </label>
      <label>Personal rating
        <select bind:value={draft.rating}>
          <option value={null}>Unrated</option>
          {#each Array.from({ length: 10 }, (_, i) => (10 - i) / 2) as rating}
            <option value={rating}>{rating} ★</option>
          {/each}
        </select>
      </label>
      <label>Estimated value (€)
        <input type="number" step="0.01" min="0" max="1000000000" placeholder="Unknown"
          value={draft.value} oninput={e => draft.value = number(e.currentTarget)} />
      </label>
    {:else}
      <label>Wishlist priority
        <select bind:value={draft.priority}>
          <option value={null}>Unassigned</option>
          <option value={1}>1 · Highest</option>
          <option value={2}>2 · Medium</option>
          <option value={3}>3 · Lowest</option>
        </select>
      </label>
    {/if}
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
  </div>
  <details open={!isNew || !draft.groupId}>
    <summary>Labels, genres, artwork and identifiers</summary>
    <p>Separate multiple labels, genres or styles with semicolons.</p>
    <div class="form-grid">
      {#each tagKeys as key}
        <label>{key[0].toUpperCase() + key.slice(1)}
          <input value={text[key]} oninput={e => updateTags(key, e.currentTarget.value)} />
        </label>
      {/each}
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
