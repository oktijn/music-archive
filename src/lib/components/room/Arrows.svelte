<script lang="ts">
  let { section }: { section:string } = $props();
  const stops = ['Home','Collection','Wishlist'];
  const index = $derived(stops.findIndex(name => name.toLowerCase() === section));
</script>

<nav aria-label="Move through the room">
  {#each [-1,1] as direction}
    {@const destination = stops[index + direction]}
    {#if destination}
      <a class:right={direction === 1} href={destination === 'Home' ? '/' : '/' + destination.toLowerCase()}>
        <svg width="26" height="32" viewBox="0 0 26 32" aria-hidden="true">
          <path d="M17 3 4 16l13 13M4 16h21" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round"/>
        </svg>
        <span>{destination}</span>
      </a>
    {/if}
  {/each}
</nav>

<style>
  a {position:fixed;left:0;top:50%;transform:translateY(-50%);z-index:5;display:flex;align-items:center;
    gap:6px;min-height:84px;padding:0 9px;font:600 14px Georgia,serif;color:#926923;
    text-shadow:0 0 2px #fff,0 1px 4px #fff,0 0 8px #fff;opacity:.94;transition:opacity .2s,color .2s}
  svg {stroke-width:1.45;filter:drop-shadow(0 1px 1px #0004);transition:stroke-width .18s}
  a:before {content:'';position:absolute;inset:-12vh -4vw;z-index:-1;pointer-events:none;opacity:0;
    background:radial-gradient(ellipse at left,#18140fdf 20%,transparent 73%);transition:opacity .22s}
  a.right {left:auto;right:0;flex-direction:row-reverse}
  .right svg,.right:before {transform:scaleX(-1)}
  a:is(:hover,:focus-visible),:global([data-wall=black]) a,:global([data-wall=brick]) a {
    color:#ffdf9c;opacity:1;text-shadow:0 1px 3px #120f0988}
  :global([data-wall=brick]) a:before {opacity:.67}
  a:is(:hover,:focus-visible):before {opacity:1}
  a:is(:hover,:focus-visible) svg {stroke-width:2.6}
  @media(max-width:1200px){
    a {font-size:12px;gap:4px;padding-inline:5px}
    svg {width:18px}
  }
  @media(max-width:980px) {
    nav {position:sticky;top:0;z-index:6;display:flex;justify-content:space-between;background:var(--wall);box-shadow:0 2px 6px #0001}
    a {position:relative;transform:none;min-height:44px;padding-inline:12px;overflow:hidden;font-size:14px}
    a.right {margin-left:auto}
  }
</style>
