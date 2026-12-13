<script module lang="ts">
  type Vocabulary = {tags:string[];partial:boolean};
  const requests = new Map<string,Promise<Vocabulary>>();
  function load(group:string | null) {
    const url = '/api/vocabulary' + (group ? '?group=' + group : '');
    if (!requests.has(url)) {
      requests.set(url, fetch(url).then(r => {
        if (!r.ok) throw new Error();
        return r.json();
      }).finally(()=> requests.delete(url)));
    }
    return requests.get(url)!;
  }
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import { tagKey } from '../music/vocabulary.ts';
  let { label, group, values = $bindable([]), name, changed }: {
    label:string; group:string|null; values?:string[]; name:string; changed?:()=>void
  } = $props();
  const id = $props.id();
  let query = $state('');
  let source = $state.raw<Vocabulary>();
  let cursor = $state(-1);
  let failed = $state(false), focused = $state(false), loading = $state(false);
  let list = $state<HTMLElement>();
  let input:HTMLInputElement;
  const keys = $derived(new Set(values.map(tagKey)));
  const term = $derived(tagKey(query));
  const vocabulary = $derived(source?.tags.map(name=>({name,key:tagKey(name)})) ?? []);
  const matches = $derived.by(()=>{
    if (!term) return [];
    const prefix:string[] = [], other:string[] = [];
    for (const {key,name} of vocabulary) {
      if (!key.includes(term) || keys.has(key)) continue;
      if (key === term) prefix.unshift(name);
      else if (key.startsWith(term)) prefix.push(name);
      else other.push(name);
    }
    return prefix.concat(other);
  });
  const options = $derived(matches.slice(0,40));
  const expanded = $derived(focused && Boolean(term));

  async function lookup() {
    if (source || loading || !query.trim()) return;
    loading = true;
    failed = false;
    try { source = await load(group); }
    catch { failed = true; }
    finally { loading = false; }
  }
  function confirm(tag?:string) {
    if (!tag || keys.has(tagKey(tag))) return;
    values = [...values,tag];
    changed?.();
    query = '';
    input.setCustomValidity('');
    cursor = -1;
    input.focus();
  }
  async function keydown(event:KeyboardEvent) {
    if (event.isComposing) return;
    if (event.key === 'Escape' && expanded) {
      event.preventDefault();
      focused = false;
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      const exact = options.find(tag=>tagKey(tag) === term);
      confirm(options[cursor] ?? exact ?? (!keys.has(term) && options.length === 1 ? options[0] : undefined));
      return;
    }
    if (!options.length || !['ArrowUp','ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    focused = true;
    cursor = event.key === 'ArrowDown' ? (cursor+1)%options.length : cursor <= 0 ? options.length-1 : cursor-1;
    await tick();
    list?.children[cursor]?.scrollIntoView({block:'nearest'});
  }
</script>

<div class="field">
  <label for={id}>{label}</label>
  <div class="chips">
    {#each values as tag}
      <button type="button" aria-label={'Remove ' + tag} onclick={() => {values=values.filter(v=>v!==tag);changed?.()}}>{tag} ×</button>
    {/each}
  </div>
  <input type="hidden" {name} value={values.join('; ')} />
  <input {id} bind:this={input} role="combobox" autocomplete="off" placeholder="Find a MusicBrainz tag"
    aria-expanded={expanded} aria-autocomplete="list" aria-controls={id+'-list'}
    aria-activedescendant={expanded && cursor>=0 ? id+'-'+cursor : undefined}
    value={query} oninput={e=>{
      query=e.currentTarget.value;focused=true;cursor=-1;
      input.setCustomValidity(query.trim() ? 'Choose a suggestion or clear this search.' : '');
      lookup();
    }} onfocus={()=>{focused=true;lookup()}} onblur={()=>focused=false} onkeydown={keydown}/>
  {#if expanded}
    <div role="listbox" aria-label={label} id={id+'-list'} bind:this={list}>
      {#each options as tag,i}
        <button role="option" aria-selected={cursor === i} id={id+'-'+i} type="button" tabindex="-1"
          onmousedown={e=>e.preventDefault()} onclick={()=>confirm(tag)}>{tag}</button>
      {:else}
        <span>{loading ? 'Checking MusicBrainz…' : failed ? 'Lookup failed. Refocus to retry.' :
          keys.has(term) ? 'Already selected' : 'No verified matches'}</span>
      {/each}
      {#if options.length < matches.length}<span>Type more to narrow the results.</span>{/if}
      {#if source?.partial}<span>Some MusicBrainz tags are unavailable.</span>{/if}
    </div>
  {/if}
</div>

<style>
  .field {position:relative;min-width:0;align-self:end}
  .chips {display:flex;gap:4px;flex-wrap:wrap;margin:5px 0}
  .chips button {padding:4px 7px;background:#282722;border:1px solid #aa956d;color:var(--gold);font-size:13px;overflow-wrap:anywhere}
  [role=listbox] {position:absolute;top:calc(100% + 3px);z-index:5;width:100%;max-height:min(190px,32vh);
    overflow:auto;overscroll-behavior:contain;background:#171816;color:var(--ivory);border:1px solid #787266;box-shadow:0 6px 16px #0006}
  [role=option],span {display:block;text-align:left;width:100%;padding:8px;font-size:13px;overflow-wrap:anywhere}
  [role=option]:hover,[aria-selected=true] {background:#433a2d;color:var(--gold)}
</style>
