<script lang="ts">
  import {platform} from './platform.ts';
  let {choose,busy}:{choose:(name:string)=>void;busy:boolean}=$props();
  const app=platform();
  const ready=(name:string)=>app.session.providers.includes(name);
  const missing=$derived(['Google','Spotify'].filter(name=>!ready(name.toLowerCase())));
</script>

<div class="providers">
  <button aria-label="Sign in with Google" disabled={busy||!ready('google')} onclick={()=>choose('google')}>
    <img alt="" src="/identity/google.png" width="198" height="44"/>
  </button>
  <button class="spotify" aria-label="Sign in with Spotify" disabled={busy||!ready('spotify')} onclick={()=>choose('spotify')}>
    Sign in with <img alt="" src="/identity/spotify.svg" width="78"/>
  </button>
  {#if missing.length}<small>{missing.join(' and ')} sign-in requires OAuth credentials on the server.</small>{/if}
  {#if ready('spotify')}<small>Link Spotify in Account & Privacy before using it to sign in.</small>{/if}
</div>

<style>
  .providers{display:grid;justify-items:center;gap:10px;border-top:var(--rule);padding-top:16px}
  button{display:flex;align-items:center;justify-content:center;gap:8px;width:198px;height:44px;border-radius:22px}
  button:enabled:hover{outline:2px solid var(--gold);outline-offset:2px}
  .spotify{background:#000;color:white;font:600 14px Arial,sans-serif}
  small{font-size:12px;line-height:1.45;text-align:center;max-width:36ch;color:var(--muted)}
</style>
