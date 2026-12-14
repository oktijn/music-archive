<script lang="ts">
  import Modal from './Modal.svelte';
  import {api,connect,platform,type Prompt,type Mode} from './platform.ts';
  import {untrack} from 'svelte';
  let {prompt,close,success}:{prompt:Prompt;close:()=>void;success:()=>Promise<void>}=$props();
  const app=platform();
  const titles={login:'Sign in',register:'Create account',forgot:'Forgot password',resend:'Resend verification',verify:'Verify email',reset:'Set password'};
  let mode=$state<Mode>(untrack(()=>prompt.mode));
  let login=$state(''),password=$state(''),email=$state(''),name=$state('');
  let busy=$state(false), message=$state('');
  function go(next:Mode){mode=next;password='';message=''}
  async function submit(provider?:string){
    if(busy) return;
    busy=true;message='';
    try{
      if(provider){await connect(provider);return}
      const token=prompt.token;
      const inputs={login:{login,password},register:{name,email,password},forgot:{email},resend:{email},verify:{token},reset:{token,password}};
      await api('auth/'+mode,inputs[mode]);
      if(mode==='login'){await success();return}
      const done=mode;
      if(email) login=email;
      go('login');
      message=done==='verify'?'Email verified. You can now sign in.':done==='reset'?'Password saved. Sign in again.':
        'If eligible, you will receive a link by email. In local mode, check the development mailbox.';
    }catch(e){message=(e as Error).message}
    finally{busy=false}
  }
</script>
<Modal title={prompt.reason && mode==='login'?'Hold up! Sign in first.':titles[mode]} close={()=>{if(!busy)close()}}>
  {#if prompt.reason && mode==='login'}<p>{prompt.reason} requires a Music Archive account. You’ll stay in this room.</p>{/if}
  {#if message}<p role="status">{message}</p>{/if}
  <form onsubmit={e=>{e.preventDefault();submit()}}>
    {#if mode==='login'}<label>Username or email<input required autocomplete="username" bind:value={login}/></label>
    {:else if mode==='register'}
      <label>Username<input required autocomplete="username" pattern={'[a-zA-Z0-9_]{3,30}'} placeholder="3–30 letters, numbers or _" bind:value={name}/></label>
      <p>Your room starts unlisted. Anyone with its username can visit until you make it private.</p>
    {/if}
    {#if ['register','forgot','resend'].includes(mode)}<label>Email<input type="email" required autocomplete="email" bind:value={email}/></label>{/if}
    {#if ['login','register','reset'].includes(mode)}
      <label>Password{mode!=='login'?' · at least 12 characters':''}
        <input type="password" required autocomplete={mode==='login'?'current-password':'new-password'} minlength={mode==='login'?1:12} maxlength="128" bind:value={password}/></label>
    {/if}
    <button class="hardware" disabled={busy}><span>{busy?'Please wait…':mode==='login'?'Log in':mode==='forgot'?'Request reset':titles[mode]}</span></button>
  </form>
  {#if mode==='login'}
    <div><button class="link" disabled={busy} onclick={()=>go('forgot')}>Forgot password?</button>
      <button class="link" disabled={busy} onclick={()=>go('resend')}>Resend verification</button></div>
    {#each ['Google','Spotify'] as name}
      {@const ready=app.session.providers.includes(name.toLowerCase())}
      <button class="btn" disabled={busy||!ready} onclick={()=>submit(name.toLowerCase())}>Continue with {name}{ready?'':' · not configured'}</button>
    {/each}
    {#if app.session.providers.includes('spotify')}<p>First link Spotify in Account & Privacy.</p>{/if}
    <button class="link" disabled={busy} onclick={()=>go('register')}>Don’t have an account? Create one.</button>
  {:else}
    <button class="link" disabled={busy} onclick={()=>go('login')}>Back to sign in</button>
  {/if}
</Modal>
<style>div{display:flex;gap:12px;justify-content:space-between;font-size:13px}</style>
