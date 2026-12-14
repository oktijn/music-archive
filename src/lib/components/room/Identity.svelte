<script lang="ts">
  import {goto} from '$app/navigation';
  import {reasons} from '../../room/account.ts';
  import {platform,api} from '../platform.ts';
  import Avatar from '../Avatar.svelte';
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
  <div class="portrait"><Avatar picture={p.picture}/></div>
  <div class="info">
    {#if p.displayName}<strong>{p.displayName}</strong>{/if}
    <h2>@{p.username}</h2>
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
  .portrait{width:94px;aspect-ratio:1}
  .info{flex:1;min-width:min(100%,180px);overflow-wrap:anywhere;container-type:inline-size}
  strong{display:block;font:italic 600 20px Georgia;margin-bottom:6px}
  h2{width:fit-content;max-width:100%;padding:9px 16px 10px;
    background:linear-gradient(167deg,#ffffff0b 25%,#ffffff04 26% 52%,transparent 53%),var(--glass);
    border:2px solid #494843;border-top-color:#373631;border-bottom-color:#b4aea0;border-radius:4px;
    box-shadow:var(--bezel);font:500 clamp(13px,5.3cqw,20px)/1.25 var(--mono);letter-spacing:.025em;
    color:#ffcb84;text-shadow:0 0 6px #f49c4a60}
  small{display:block;margin-top:8px}
  a,.counts button:enabled:hover{text-decoration:underline;color:inherit}
  .counts{display:flex;gap:14px;font-size:12px;margin-top:8px;flex-wrap:wrap}
  .counts button{color:inherit}
  @media(max-width:600px){h2{padding:7px 9px}.portrait{width:62px}.identity{gap:8px}.info{min-width:120px}.counts{gap:6px}}
</style>
