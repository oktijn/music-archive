<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import { goto } from '$app/navigation';
  import { destination, stops } from '../../room/navigation.ts';

  let {section}:{section:string} = $props();
  const index = $derived(stops.findIndex(s=>s.toLowerCase()===section));
  let target = untrack(()=>index);
  $effect(()=>{target=index});
  let guide = $state(false);
  let start:{x:number;y:number} | undefined;
  const shortcut = 'music-archive:navigation:1';

  async function move(next:number|null) {
    if (next === null || next === target) return;
    guide = false;
    target = next;
    try { await goto(['/', '/collection', '/wishlist'][next],{reset:false}); }
    finally { if (next === target) target = index; }
  }

  function blocked(e:Event) {
    return e.defaultPrevented || document.querySelector('dialog[open]') ||
      (e.target instanceof Element && e.target.closest('input,textarea,select,[contenteditable],[role=combobox],[role=listbox],[role=tablist]'));
  }
  function keydown(e:KeyboardEvent) {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || blocked(e)) return;
    const next = destination(target,e.key);
    if (next === null) return;
    e.preventDefault();
    if (!e.repeat) move(next);
  }
  function startSwipe(e:TouchEvent) {
    const point = e.touches[0];
    start = !blocked(e) && e.touches.length===1 ? {x:point.clientX,y:point.clientY} : undefined;
  }
  function endSwipe(e:TouchEvent) {
    const origin = start;
    start = undefined;
    if (!origin || blocked(e) || e.touches.length) return;
    const point = e.changedTouches[0];
    const dx = point.clientX-origin.x;
    if (Math.abs(dx) > Math.max(64,2*Math.abs(point.clientY-origin.y)))
      move(destination(target,dx>0 ? 'a' : 'd'));
  }

  onMount(()=>{
    try { if (localStorage.getItem(shortcut)) return; } catch { return; }
    const timer = setTimeout(()=>{
      if (document.querySelector('dialog[open]')) return;
      guide = true;
      try { localStorage.setItem(shortcut,'shown'); } catch { /* Optional hint. */ }
    },2000);
    const hide = setTimeout(()=>guide=false,11500);
    return ()=>{clearTimeout(timer);clearTimeout(hide)};
  });
</script>
<svelte:window onkeydown={keydown} ontouchstart={startSwipe} ontouchend={endSwipe} ontouchcancel={()=>start=undefined} />

<nav aria-label="Room">
  <select aria-label="Destination" value={index} onchange={e=>{move(Number(e.currentTarget.value));e.currentTarget.blur()}}>
    {#each stops as stop,i}<option value={i}>{i+1} · {stop}</option>{/each}
  </select>
</nav>
{#if guide}
  <aside role="status">
    Look around using ← → or A / D. Press 1, 2 or 3 to jump directly to a destination. Swipe on touchscreens.
    <button aria-label="Dismiss navigation tip" onclick={()=>guide=false}>×</button>
  </aside>
{/if}

<style>
  select {min-width:120px;color:var(--gold);font:13px var(--mono);background:var(--glass);box-shadow:var(--bezel)}
  option {background:#171817}
  aside {position:fixed;bottom:20px;left:20px;width:min(342px,calc(100vw - 40px));padding:16px 38px 16px 17px;
    background:var(--metal);color:var(--gold);font:14px/1.5 var(--sans);border:1px solid #756b57;border-radius:4px;
    box-shadow:0 6px 16px #0005;z-index:10}
  aside button {position:absolute;top:2px;right:2px;width:32px;height:32px;font-size:20px}
  @media(max-width:550px){select {font-size:12px;min-width:0;padding:0 4px;max-width:107px}}
</style>
