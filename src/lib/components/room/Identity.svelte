<script lang="ts">
  import {goto} from '$app/navigation';
  import {reasons} from '../../room/account.ts';
  import {platform,api} from '../platform.ts';
  import Modal from '../Modal.svelte';
  import People from './People.svelte';
  const app=platform();
  const room=$derived(app.room);
  const p=$derived(room.profile);
  const titles={followers:'Followers',following:'Following',menu:'Room options',report:'Report account',block:'Block account?'};
  let panel=$state<keyof typeof titles>();
  let busy=$state(false),message=$state(''),reason=$state<string>(reasons[0]),details=$state('');
  function allowed(verb:string){
    if(app.session.user)return true;
    panel=undefined;app.prompt('login',verb);
    return false;
  }
  async function act(action:'like'|'follow'|'block'|'report',on=true){
    if(!allowed({like:'Liking this profile',follow:'Following this account',block:'Blocking this account',report:'Reporting this account'}[action]))return;
    busy=true;message='';
    try{
      await api('social',{action,username:p.username,on,reason,details});
      panel=undefined;
      if(action==='block')await goto('/');
      else if(action==='report'){message='Report saved for future review.';details=''}
      else await app.reload();
    }catch(e){message=(e as Error).message}
    finally{busy=false}
  }
</script>

<div class="identity">
  <div class="portrait">{#if p.picture}<img src={p.picture} alt=""/>{:else}{p.username[0].toUpperCase()}{/if}</div>
  <div class="info">
    <h2>{p.displayName || '@'+p.username}</h2>{#if p.displayName}<span>@{p.username}</span>{/if}
    {#if room.self}<small>{p.private?'Private':'Unlisted'} · <a href={'/u/'+p.username}>Room link</a></small>{/if}
    <div class="counts">
      <button disabled={!room.self&&!p.followers} onclick={()=>panel='followers'}>{room.followers} followers</button>
      <button disabled={!room.self&&!p.following} onclick={()=>panel='following'}>{room.following} following</button>
    </div>
  </div>
  {#if room.self}
    <span>♥ {room.likes}</span><button class="btn" onclick={app.settings}>Edit profile</button>
  {:else}
    <button class="btn" disabled={busy} aria-pressed={room.follows} onclick={()=>act('follow',!room.follows)}>
      {room.follows?'Following':room.followsYou?'Follow back':'Follow'}</button>
    <button class="btn" disabled={busy} aria-pressed={room.liked} aria-label={room.liked?'Unlike profile':'Like profile'} onclick={()=>act('like',!room.liked)}>{room.liked?'♥':'♡'} {room.likes}</button>
    <button class="btn" aria-label="Room options" onclick={()=>panel='menu'}>•••</button>
  {/if}
</div>
{#if message && !panel}<p role="status">{message}</p>{/if}
{#if panel}
  <Modal title={titles[panel]} close={()=>panel=undefined}>
    {#if panel==='followers'||panel==='following'}<People list={panel}/>
    {:else if panel==='menu'}
      <button class="btn" onclick={()=>{if(allowed('Blocking this account'))panel='block'}}>Block user</button>
      <button class="btn" onclick={()=>{if(allowed('Reporting this account'))panel='report'}}>Report user</button>
    {:else if panel==='block'}
      <p>You and @{p.username} will lose access to each other’s rooms while signed in. Mutual follows and likes will be removed. Unlisted rooms are still visible to signed-out visitors.</p>
      <button class="btn" disabled={busy} onclick={()=>act('block')}>Block @{p.username}</button>
    {:else}
      <label>Reason<select bind:value={reason}>{#each reasons as r}<option>{r}</option>{/each}</select></label>
      <label>Details (optional)<textarea bind:value={details} maxlength="1500"></textarea></label>
      <p>Reports are stored privately. There is no live moderation service.</p>
      <button class="btn" disabled={busy} onclick={()=>act('report')}>Submit report</button>
    {/if}
    {#if message}<p role="status">{message}</p>{/if}
    <button class="link" onclick={()=>panel=undefined}>Close</button>
  </Modal>
{/if}
<style>
  .identity{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-bottom:18px;font:14px var(--mono);color:var(--face-text,var(--gold))}
  .portrait{width:88px;aspect-ratio:1;display:grid;place-items:center;background:var(--glass);color:var(--gold);box-shadow:var(--bezel);border:4px solid #6f6b60;font:italic 42px Georgia}
  img{width:100%;height:100%;min-height:0;object-fit:cover}
  h2{font:italic 600 26px Georgia;margin-bottom:3px}
  .info{flex:1;min-width:min(100%,170px);overflow-wrap:anywhere}
  small{margin-left:12px}
  a,.counts button:enabled:hover{text-decoration:underline;color:inherit}
  .counts{display:flex;gap:14px;font-size:12px;margin-top:8px;flex-wrap:wrap}
  .counts button{color:inherit}
  @media(max-width:600px){h2{font-size:19px}small{margin-left:0}.portrait{width:54px}.identity{gap:8px}.info{min-width:120px}.counts{gap:6px}}
</style>
