<script lang="ts">
  import { onMount } from 'svelte';
  import { getArtwork } from './artwork.svelte.ts';
  import type { Release } from '../music/release.ts';

  let { release, cover, close }: { release: Release; cover: HTMLElement; close: () => void } = $props();
  const cache = getArtwork();
  const key = $derived(cache.url(release.id));
  const large = $derived(cache.images.get(key + '&large'));
  const ready = $derived(large?.src ?? cache.images.get(key)?.src);
  const original = $derived(cache.versions[release.id]?.startsWith('local-') ? key + '&original' :
    release.artwork?.includes('.mzstatic.com/') ? release.artwork : null);
  let modal: HTMLDialogElement;
  let surface: HTMLButtonElement;
  let reduced = false;
  let frame:HTMLDivElement;
  let flight:Animation|undefined;
  let leaving=false;
  function glide(reverse=false){
    const from=cover.getBoundingClientRect();
    const to=frame.getBoundingClientRect();
    const shift='translate('+(from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')';
    return frame.animate([{transform:shift,opacity:.8},{transform:'none',opacity:1}],{
      duration:340,direction:reverse?'reverse':'normal',fill:'both',easing:'cubic-bezier(.44,.02,.22,1)'
    });
  }
  function dismiss(){
    if(leaving)return;
    if(reduced)return close();
    leaving=true;
    surface.style.transform='none';
    modal.classList.add('leaving');
    if(flight?.playState==='running')flight.reverse();
    else{flight?.cancel();flight=glide(true)}
    flight.finished.then(close,close);
  }

  onMount(() => {
    modal.showModal();
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(!reduced)flight=glide();
    return ()=>{flight?.cancel();modal.close();cover?.focus({preventScroll:true})};
  });
  function move(e: PointerEvent) {
    if (reduced || leaving || e.pointerType !== 'mouse') return;
    const rect = modal.getBoundingClientRect();
    const x = (e.clientX-rect.left)/rect.width, y = (e.clientY-rect.top)/rect.height;
    surface.style.transform = 'perspective(1300px) rotateY(' + (x-.5)*12 + 'deg) rotateX(' + (.5-y)*12 + 'deg)';
    surface.style.setProperty('--x', x*100+'%');
    surface.style.setProperty('--y', y*100+'%');
  }
</script>

<dialog bind:this={modal} aria-label="Enlarged artwork" oncancel={e => { e.preventDefault(); dismiss(); }}
  onpointerdown={e => { if (e.target === modal) dismiss(); }}>
  <div bind:this={frame}><button bind:this={surface} aria-label="Return to release" onclick={dismiss}
    onpointermove={move} onpointerleave={() => surface.style.transform = 'none'}>
    <img src={ready} alt={release.title} referrerpolicy="no-referrer" />
    {#if original && (!large || Math.min(innerWidth,innerHeight)*devicePixelRatio > 1200)}
      <img src={original} alt="" referrerpolicy="no-referrer" onerror={e => e.currentTarget.setAttribute('hidden','')} />
    {/if}
  </button></div>
</dialog>

<style>
  dialog {overflow:visible;padding:0;border:none;background:none;width:min(87dvh,91vw,1440px);aspect-ratio:1}
  div{width:100%;height:100%;transform-origin:top left}
  dialog::backdrop {background:#0807058f;animation:shade .34s both}
  dialog:global(.leaving)::backdrop{animation:lighten .34s both}
  @keyframes shade{from{opacity:0}}
  @keyframes lighten{to{opacity:0}}
  button {display:block;position:relative;width:100%;height:100%;cursor:zoom-out;transition:transform .38s ease}
  button:hover {transition-duration:.13s}
  img {position:absolute;inset:0;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 14px 28px #000b)}
  button:after {content:'';position:absolute;inset:0;opacity:0;transition:opacity .32s;
    background:radial-gradient(ellipse at var(--x,50%) var(--y,50%),#fff2,transparent 58%)}
  @media(hover:hover) and (prefers-reduced-motion:no-preference){button:hover:after {opacity:1}}
</style>
