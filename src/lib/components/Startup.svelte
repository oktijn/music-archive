<script lang="ts">
  import {fade} from 'svelte/transition';
  let {failure,retry}:{failure:string;retry:()=>void}=$props();
  function leave(node:Element){
    return fade(node,{duration:matchMedia('(prefers-reduced-motion: reduce)').matches?0:260});
  }
</script>

<div class="startup" out:leave>
  <img src="/record.svg" width="82" height="82" alt=""/>
  <div class="title">Music Archive</div>
  {#if failure}
    <p role="alert">{failure}</p>
    <button class="btn" onclick={retry}>Retry</button>
  {:else}
    <div role="progressbar" aria-label="Opening Music Archive"></div>
  {/if}
</div>

<style>
  .startup{position:fixed;inset:0;z-index:500;display:grid;place-items:center;align-content:center;
    gap:18px;background:#141615;color:var(--ivory);text-align:center}
  .title{font:italic 600 clamp(30px,5vw,39px)/1 Georgia,serif;letter-spacing:-.04em}
  [role=progressbar]{width:min(235px,64vw);height:10px;border-radius:4px;
    background:#090a09;box-shadow:var(--bezel);padding:2px;margin-top:8px;overflow:hidden}
  [role=progressbar]:before{content:'';display:block;width:45%;height:100%;border-radius:3px;
    background:linear-gradient(#ffbd86,#f2652a 60%,#b42d0b);box-shadow:0 0 9px #fc5621a6;
    animation:sweep 1.15s ease-in-out infinite alternate}
  @keyframes sweep{to{transform:translateX(122%)}}
  p{max-width:min(38ch,88vw);line-height:1.55}
  @media(prefers-reduced-motion:reduce){[role=progressbar]:before{animation:none;margin:auto}}
</style>
