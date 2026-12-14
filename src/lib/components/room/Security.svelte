<script lang="ts">
  import {api,connect,platform} from '../platform.ts';
  import {passwordHint,passwordIssue} from '../../room/credentials.ts';
  import People from './People.svelte';
  const app=platform();
  const linked=(provider:string)=>app.session.methods.some(m=>m.provider===provider);
  let current=$state(''),password=$state(''),confirmation=$state(''),message=$state(''),busy=$state(false);
  async function perform(action:string,provider?:string){
    busy=true;message='';
    try{
      if(action==='signout')await app.signOut();
      else if(action==='connect')await connect(provider!,true);
      else if(action==='change'){
        const issue=passwordIssue(password);
        if(issue){message=issue;return}
        await api('auth/change',{current,password});
        current=password='';message='Your password has been changed successfully.';
      }else if(action==='delete'){
        await api('auth/delete',{confirmation,password:current||undefined});
        location.replace('/');
      }else{
        await api('auth/disconnect',{provider});location.reload();
      }
    }catch(e){message=(e as Error).message}
    finally{busy=false}
  }
</script>
<hr/>
<h3>Sign-in & security</h3>
<p>Email verified. Security changes take effect immediately and require a recent sign-in. Save your room before leaving this page.</p>
<button class="btn" disabled={busy} onclick={()=>perform('signout')}>Sign out</button>
<details>
  <summary>Connected accounts</summary>
  <p>Sign-in only. Listening history uses your separate Stats.fm setting.</p>
  {#each ['Google','Spotify'] as name}
    {@const id=name.toLowerCase()}
    {@const ready=app.session.providers.includes(id)}
    <button class="btn" disabled={busy||(!ready&&!linked(id))||(linked(id)&&app.session.methods.length===1)}
      onclick={()=>perform(linked(id)?'disconnect':'connect',id)}>
      {linked(id)?'Disconnect':ready?'Connect':''} {name}{!ready?' · not configured':''}
    </button>
  {/each}
</details>
<details>
  <summary>Password & recovery</summary>
  <p>For a recovery link, sign out and choose Forgot password.</p>
  {#if linked('credential')}
    <form onsubmit={e=>{e.preventDefault();perform('change')}}>
      <label>Current password<input type="password" required autocomplete="current-password" bind:value={current}/></label>
      <label>New password <small>{passwordHint}</small><input type="password" required autocomplete="new-password" bind:value={password}/></label>
      <button class="btn" disabled={busy}>Change password</button>
    </form>
  {/if}
</details>
<details><summary>Blocked accounts</summary><People list="blocked"/></details>
<details>
  <summary>Delete account</summary>
  <p>Permanently remove your library, artwork uploads, profile, scores and relationships. This cannot be undone. Backups expire separately.</p>
  <form onsubmit={e=>{e.preventDefault();perform('delete')}}>
    {#if linked('credential')}<label>Confirm password<input type="password" required autocomplete="current-password" bind:value={current}/></label>{/if}
    <label>Type DELETE to confirm<input autocomplete="off" required bind:value={confirmation}/></label>
    <button class="btn" disabled={busy||confirmation!=='DELETE'}>Permanently delete my account</button>
  </form>
</details>
{#if message}<p role="status">{message}</p>{/if}
<style>
  hr,details{border:none;border-top:var(--rule);margin:18px 0}
  summary{cursor:pointer;padding:12px 0;color:var(--gold)}
  p,label{margin:12px 0;font:14px/1.6 var(--sans)}
</style>
