<script lang="ts">
  import { incomplete, manualFields, missing, type Proposal } from '../music/completion.ts';
  import { tags, releaseTypes, type Release } from '../music/release.ts';
  import TagInput from './TagInput.svelte';
  import Package from './Package.svelte';

  let { records, refresh }: { records:Release[]; refresh:()=>Promise<void> } = $props();
  const names = {year:'Original year',type:'Release type',labels:'Label',genres:'Genre',styles:'Style'};
  let skipped = $state<string[]>([]);
  let pending = $state(false), error = $state('');
  const queue = $derived(incomplete(records,true));
  let frozen = $state.raw<Release>();
  const row = $derived(frozen ?? queue.find(r => !skipped.includes(r.id)));
  function skip() {
    if (row) skipped.push(row.id);
    frozen = undefined;
    error = '';
  }
  async function save(form:HTMLFormElement, original:Release) {
    const input = new FormData(form);
    const patch:Proposal = {};
    for (const key of manualFields) {
      const value = input.get(key)?.toString().trim();
      if (!value) continue;
      if (key === 'year') patch.year = Number(value);
      else if (key === 'type') patch.type = releaseTypes.find(v => v === value);
      else patch[key] = tags(value);
    }
    if (!Object.keys(patch).length) {error = 'Fill at least one field or skip this release.';return}
    pending = true;
    error = '';
    try {
      const response = await fetch('/api/library',{ method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'complete',original,patch}) });
      if (!response.ok) {error = (await response.json()).message || 'Save failed.';return}
      skip();
      await refresh();
    } catch {error = 'Could not verify the write. Refresh before retrying.'}
    finally {pending = false}
  }
</script>

<section class="instrument">
  <header><h2>Catalogue notes</h2><span>Complete missing metadata</span></header>
  {#if row}
    {#key row.id}
      <div class="work">
        <div class="art"><Package release={row}/></div>
        <form oninput={() => frozen = row} onsubmit={e => {e.preventDefault();save(e.currentTarget,row)}}>
          <h3>{row.artist} — {row.title}</h3>
          <p>{row.status} · {row.format ?? 'Unknown format'}</p>
          <div class="fields">
            {#each manualFields.filter(key => missing(row!,key)) as key}
              {#if key === 'genres' || key === 'styles'}
                <TagInput name={key} label={names[key]} group={row.groupId} changed={()=>frozen=row} />
              {:else}
              <label>{names[key]}
                {#if key === 'type'}
                  <select name={key}><option value="">Unknown</option>{#each releaseTypes as type}<option>{type}</option>{/each}</select>
                {:else if key === 'year'}<input name={key} type="number" min="1000" max="9999"/>
                {:else}<input name={key} placeholder="Separate labels with ;"/>{/if}
              </label>
              {/if}
            {/each}
          </div>
          {#if error}<p class="notice" role="alert">{error}</p>{/if}
          <button type="submit" class="btn primary" disabled={pending}>{pending ? 'Saving…' : 'Save'}</button>
          <button type="button" class="btn" disabled={pending} onclick={skip}>Skip</button>
        </form>
      </div>
    {/key}
  {:else if queue.length}<button class="link" onclick={() => skipped = []}>Revisit skipped releases</button>
  {:else}<p>Catalogue notes are complete.</p>{/if}
</section>

<style>
  .work:has(:global([aria-expanded=true])) {padding-bottom:min(130px,24vh)}
  .work {display:grid;grid-template-columns:minmax(110px,185px) 1fr;align-items:center;gap:var(--gap)}
  .fields {display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:15px}
  button {margin-right:8px}
  p {color:var(--muted);font-size:13px;margin:6px 0 13px}
  @media(max-width:650px){.work{grid-template-columns:1fr}.art{width:120px}}
</style>
