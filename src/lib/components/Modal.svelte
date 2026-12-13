<script lang="ts">
  import {onMount,type Snippet} from 'svelte';
  let {title,close,children}:{title:string;close:()=>void;children:Snippet}=$props();
  let dialog:HTMLDialogElement;
  onMount(()=>{dialog.showModal();return ()=>dialog.close()});
</script>

<dialog bind:this={dialog} aria-label={title} oncancel={e=>{e.preventDefault();close()}}
  onpointerdown={e=>{if(e.target===dialog) close()}}>
  <section><h2>{title}</h2>{@render children()}</section>
</dialog>
<style>
  dialog{width:min(450px,94vw);max-height:90dvh;padding:0;border:6px solid #554234;border-radius:4px;
    background:var(--metal);color:var(--ivory);box-shadow:0 12px 50px #000b}
  dialog::backdrop{background:#12100dc4;backdrop-filter:blur(7px)}
  section{padding:clamp(16px,4vw,30px);display:grid;gap:14px;box-shadow:var(--bezel)}
  h2{color:var(--gold);font:italic 600 26px/1.1 Georgia}
  section :global(form){display:grid;gap:14px}
  section :global(p){font-size:14px;line-height:1.55}
</style>
