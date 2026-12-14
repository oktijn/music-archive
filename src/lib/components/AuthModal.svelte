<script lang="ts">
  import {untrack,tick} from 'svelte';
  import {api,connect,platform,RequestError,type Prompt,type Mode} from './platform.ts';
  import {emailIssue,normalizeName,passwordHint,passwordIssue,usernameIssue} from '../room/credentials.ts';
  import Modal from './Modal.svelte';
  import Providers from './Providers.svelte';

  let {prompt,close,success}:{prompt:Prompt;close:()=>void;success:()=>Promise<void>}=$props();
  const app=platform();
  const titles={
    login:'Sign in',register:'Create account',forgot:'Recover account',verify:'Verify email',reset:'Set password',
    registered:'Check your email',unverified:'Verification required',sent:'Check your email',
    verified:'Email verified',changed:'Password changed',failed:'Link unavailable'
  };
  type Screen=keyof typeof titles;
  type Field='name'|'email'|'password';
  let screen=$state<Screen>(untrack(()=>prompt.mode));
  let login=$state(''),password=$state(''),email=$state(''),name=$state('');
  let busy=$state(false),message=$state('');
  let setup=$state<'sent'|'retry'>();
  let errors=$state<Partial<Record<Field,string>>>({});
  let body:HTMLDivElement;
  let revision=0;
  const local=$derived(app.session.localMail);
  const delivery=$derived(local?'Open the newest JSON file addressed to you in .local/mail and visit its “url” in your browser.':'Open the most recent email in your inbox.');
  const fields={name:usernameIssue,email:emailIssue,password:passwordIssue};

  function go(next:Screen){
    revision++;
    screen=next;password='';message='';errors={};
    tick().then(()=>body?.querySelector<HTMLElement>('input,button')?.focus());
  }
  function edit(field:Field,value:string){
    if(field==='name')revision++;
    if(errors[field]&&!fields[field](value))delete errors[field];
  }
  async function checkName(){
    const current=++revision;
    errors.name=usernameIssue(name);
    if(errors.name||busy)return;
    try{
      const result=await api<{available:boolean}>('auth/available',{name});
      if(revision===current&&!result.available)errors.name='Username is already taken.';
    }catch{ /* Registration repeats the check in the database. */ }
  }
  function valid(mode:Mode){
    revision++;
    if(mode==='register')errors.name=usernameIssue(name);
    if(mode==='register'||mode==='forgot')errors.email=emailIssue(email);
    if(mode==='register'||mode==='reset')errors.password=passwordIssue(password);
    if(mode==='login'&&(!login||!password))message='Enter your username or email and password.';
    if(Object.values(errors).some(Boolean)){
      tick().then(()=>body.querySelector<HTMLInputElement>('[aria-invalid=true]')?.focus());
      return false;
    }
    return !message;
  }
  async function send(action:Mode|'resend'|'provider',provider?:string){
    if(busy)return;
    message='';
    if(action!=='resend'&&action!=='provider'&&!valid(action))return;
    busy=true;
    try{
      if(action==='provider'){await connect(provider!);return}
      const token=prompt.token??'';
      const inputs={login:{login,password},register:{name,email,password},forgot:{email},resend:{login},verify:{token},reset:{token,password}};
      const result=await api<{setup?:'sent'|'retry'}>('auth/'+action,inputs[action]);
      if(action==='login'){await success();return}
      if(action==='register'||action==='forgot')login=email.trim();
      setup=result.setup;
      go(({verify:'verified',reset:'changed',register:'registered',forgot:'sent',resend:'sent'} as const)[action]);
    }catch(e){
      if(e instanceof RequestError){
        if(action==='login'&&e.status===403){go('unverified');return}
        if(action==='register'&&e.status===409){errors.name=e.message;return}
        if((action==='verify'||action==='reset')&&[400,409,410].includes(e.status))go('failed');
      }
      message=(e as Error).message;
    }finally{busy=false}
  }
</script>

{#snippet issue(field:Field)}
  {#if errors[field]}<span class="issue" id={'error-'+field} role="alert">{errors[field]}</span>{/if}
{/snippet}

<Modal title={titles[screen]} close={()=>{if(!busy)close()}}>
  <div class="content" bind:this={body}>
    {#if message}<p role="alert">{message}</p>{/if}
    {#if screen==='login'||screen==='register'||screen==='forgot'||screen==='verify'||screen==='reset'}
      {#if prompt.reason && screen==='login'}<p>{prompt.reason} requires a Music Archive account. You’ll stay in this room.</p>{/if}
      {#if screen==='forgot'}<p>Enter your account email. If verification is still needed, we’ll send that link first.</p>{/if}
      {#if screen==='verify'}<p>Confirm this email address for your Music Archive account.</p>{/if}
      <form novalidate onsubmit={e=>{e.preventDefault();send(screen as Mode)}}>
        {#if screen==='login'}
          <label>Username or email<input required autocomplete="username" autocapitalize="none" bind:value={login}/></label>
        {:else if screen==='register'}
          <label>Username
            {@render issue('name')}
            <input required autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="3–24 letters, numbers, _ or -"
              value={name} oninput={e=>{name=normalizeName(e.currentTarget.value);edit('name',name)}} onblur={checkName}
              aria-invalid={!!errors.name} aria-describedby={errors.name?'error-name':undefined}/>
          </label>
        {/if}
        {#if screen==='register'||screen==='forgot'}
          <label>Email
            {@render issue('email')}
            <input type="email" required autocomplete="email" bind:value={email} oninput={e=>edit('email',e.currentTarget.value)}
              onblur={()=>errors.email=emailIssue(email)} aria-invalid={!!errors.email} aria-describedby={errors.email?'error-email':undefined}/>
          </label>
        {/if}
        {#if screen==='login'||screen==='register'||screen==='reset'}
          <label>{screen==='reset'?'New password':'Password'}
            {#if screen!=='login'}<small>{passwordHint}</small>{/if}
            {@render issue('password')}
            <input type="password" required autocomplete={screen==='login'?'current-password':'new-password'} bind:value={password}
              oninput={e=>edit('password',e.currentTarget.value)} onblur={()=>{if(screen!=='login')errors.password=passwordIssue(password)}}
              aria-invalid={!!errors.password} aria-describedby={errors.password?'error-password':undefined}/>
          </label>
        {/if}
        <button class="hardware" disabled={busy}><span>{busy?'Please wait…':screen==='forgot'?'Send recovery link':titles[screen]}</span></button>
      </form>
    {:else if screen==='verified'}
      <p role="status">Your email address has been verified successfully.</p>
      {#if setup==='sent'}<p>We sent a separate password setup link. {delivery} Use it within 30 minutes.</p>
      {:else if setup==='retry'}<p>We couldn’t send the password setup link. Request a new one below.</p>{/if}
    {:else if screen==='changed'}
      <p role="status">Your password has been changed successfully. You can now sign in.</p>
    {:else if screen==='unverified'||screen==='registered'}
      <p role="status">{screen==='unverified'?'Your password is correct. Verify your email before signing in.':'Check your email for a verification link to finish creating your account.'} {delivery}</p>
      <button class="btn" disabled={busy} onclick={()=>send('resend')}>Resend verification</button>
    {:else if screen==='sent'}
      <p role="status">If the account is eligible, a new link is on its way. {delivery}</p>
    {/if}
    {#if screen==='login'}
      <div class="links">
        <button class="link" disabled={busy} onclick={()=>{if(login.includes('@'))email=login;go('forgot')}}>Forgot password?</button>
        <button class="link" disabled={busy} onclick={()=>go('register')}>Create account</button>
      </div>
      <Providers choose={provider=>send('provider',provider)} {busy}/>
    {:else}
      {#if screen==='failed'||(screen==='verified'&&!!setup)}
        <button class="btn" onclick={()=>go('forgot')}>{setup==='sent'?'Request another setup link':'Request a new link'}</button>
      {/if}
      <button class={screen==='changed'||screen==='verified'?'btn primary':'link'} disabled={busy} onclick={()=>go('login')}>Back to sign in</button>
    {/if}
  </div>
</Modal>

<style>
  .content{display:grid;gap:14px;min-width:0}
  .links{display:flex;gap:12px;justify-content:space-between;font-size:13px;flex-wrap:wrap}
  small{font:400 12px/1.45 var(--sans);color:var(--muted)}
  .issue{position:relative;background:#732f29;border:1px solid #d87c6b;color:#fff4ea;
    padding:6px 9px;margin-bottom:3px;justify-self:start;border-radius:3px;font:500 13px/1.4 var(--sans)}
  .issue:after{content:'';position:absolute;left:14px;bottom:-5px;width:7px;height:7px;transform:rotate(45deg);
    background:inherit;border:solid #d87c6b;border-width:0 1px 1px 0}
  input[aria-invalid=true]{border-color:#d87c6b}
  p[role=alert]{color:#ffb5a5}
</style>
