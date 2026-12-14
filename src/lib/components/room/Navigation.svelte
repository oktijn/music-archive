<script lang="ts">
  import {onMount} from 'svelte';
  import {destination,stops} from '../../room/navigation.ts';
  import type {Travel} from './travel.svelte.ts';
  let {section,username,travel}:{section:string;username:string;travel:Travel}=$props();
  const index=$derived(stops.findIndex(s=>s.toLowerCase()===section));
  function keydown(e:KeyboardEvent){
    if(e.isComposing||e.repeat||e.defaultPrevented||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
      document.querySelector('dialog[open]')||e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable],[role=combobox],[role=listbox],[role=tablist]'))return;
    if(index<0&&!/^[123]$/.test(e.key))return;
    const next=e.key==='Escape'?-1:destination(index,e.key);
    if(next===null||next===index)return;
    e.preventDefault();travel.move(next,username);
  }
  onMount(()=>travel.teach());
</script>
<svelte:window onkeydown={keydown}/>
<nav aria-label="Room">
  <select aria-label="Destination" value={index} onchange={e=>{travel.move(Number(e.currentTarget.value),username);e.currentTarget.blur()}}>
    <option value={-1}>Overview</option>
    {#each stops as stop,i}<option value={i}>{stop}</option>{/each}
  </select>
</nav>
{#if travel.guide}
  <aside role="status">← → or A / D to move · 1 2 3 to jump · Click and drag to explore · Esc for overview.
    <span>Swipe to move. Choose Overview to pan the room.</span>
  </aside>
{/if}

<style>
  select {min-width:120px;color:var(--gold);font:13px var(--mono);background:var(--glass);box-shadow:var(--bezel)}
  option {background:#171817}
  aside {position:fixed;bottom:20px;left:20px;width:min(342px,calc(100vw - 40px));padding:16px 38px 16px 17px;
    background:var(--metal);color:var(--gold);font:14px/1.5 var(--sans);border:1px solid #756b57;border-radius:4px;
    box-shadow:0 6px 16px #0005;z-index:10}
  :global(body:has(dialog[open])) aside{visibility:hidden}
  aside{pointer-events:none;padding:11px 15px;bottom:auto;top:88px;font-size:12px;width:min(310px,86vw)}
  aside span{display:none}
  @media(pointer:coarse){aside span{display:block}aside{top:105px}}
  @media(max-width:550px){select {font-size:12px;min-width:0;padding:0 4px;max-width:106px}}
</style>
