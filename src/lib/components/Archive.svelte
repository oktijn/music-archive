<script module lang="ts">
  let initialized=false;
</script>
<script lang="ts">
  import Avatar from './Avatar.svelte';
  import Startup from './Startup.svelte';
  import {roomReady} from './startup.ts';
  import {normalizeName,usernameIssue} from '../room/credentials.ts';
  import { onMount } from 'svelte';
  import { wishlistFormats } from '#lib/music/formats.ts';
  import { setFormats } from '#lib/components/formats.ts';
  import {Travel} from './room/travel.svelte.ts';
  const travel=new Travel();
  import Navigation from '#lib/components/room/Navigation.svelte';
  import Settings from '#lib/components/room/Settings.svelte';
  import {defaultRoom,visibleRoom} from '#lib/room/configuration.ts';
  import type {Setup,Session,RoomData} from '#lib/room/account.ts';
  import {afterNavigate,goto,replaceState} from '$app/navigation';
  import {api,provide,RequestError,type Prompt} from './platform.ts';
  import AuthModal from './AuthModal.svelte';
  import type { Release } from '#lib/music/release.ts';
  import Icon from '#lib/components/Icon.svelte';
  import Room from '#lib/components/room/Room.svelte';
  import Trash from '#lib/components/Trash.svelte';
  import ReleaseDialog from '#lib/components/ReleaseDialog.svelte';
  import { ArtworkCache, setArtwork } from '#lib/components/artwork.svelte.ts';
  import '../../style.css';

  let { data }: {data:{section:string;username:string}} = $props();
  const covers = setArtwork(new ArtworkCache());
  const title = $derived(data.section[0].toUpperCase() + data.section.slice(1));
  let records = $state.raw<Release[]>();
  const formats = $derived(wishlistFormats(records ?? []));
  setFormats(() => formats);
  let updated = $state<Date>();
  let busy = $state(false);
  let error = $state('');
  let editing = $state(false);
  let trash = $state(false);
  let selected = $state.raw<Release | null | undefined>();
  let generation = 0;
  let session=$state.raw<Session>({user:null,methods:[],providers:[],localMail:false});
  let stored=$state.raw<RoomData>();
  let ready=$state(false),loading=$state(true);
  let prompt=$state.raw<Prompt>();
  let configuring=$state(false),savingRoom=$state(false),roomError=$state('');
  let visit=$state(''),visitError=$state('');
  let receiver:HTMLDivElement;
  let starting=$state(!initialized),failure=$state('');
  let incoming:Prompt|undefined,failed=false,disposed=false;

  async function start(){
    failure='';
    const unavailable=await init();
    if(disposed)return;
    if(starting){
      if(unavailable||error){failure=roomError||error;return}
      try{await roomReady(receiver)}
      catch{failure='The room could not finish loading. Check your connection and try again.';return}
      if(disposed)return;
      initialized=true;
      starting=false;
    }
    if(incoming){prompt=incoming;incoming=undefined}
    if(failed)roomError='Sign-in failed. Check your provider. Link Spotify in Settings before signing in with it.';
  }

  function visitRoom(){
    visitError=usernameIssue(visit);
    if(!visitError)goto('/u/'+encodeURIComponent(normalizeName(visit)));
  }
  let windowOverride=$state<boolean>();
  const path=$derived(data.username?'?room='+data.username:'');
  const config=$derived({...visibleRoom(stored?.config??defaultRoom(),records??[]),
    open:windowOverride??stored?.config.open??false});

  provide({
    get session(){return session},get room(){return stored!},
    settings:()=>configuring=true,prompt:(mode,reason)=>prompt={mode,reason},reload,signOut
  });
  async function reload(){
    stored=await api<RoomData>('room'+path);
  }
  async function init(){
    generation++;
    windowOverride=undefined;
    ready=false;loading=true;editing=false;configuring=false;trash=false;selected=undefined;
    prompt=undefined;records=undefined;stored=undefined;error='';roomError='';
    try{
      session=await api<Session>('auth/session');
      ready=true;
      if(session.user||data.username) {await reload();await refresh()}
    }catch(e){
      roomError=(e as Error).message;
      return !(e instanceof RequestError&&e.status===404);
    }finally{loading=false}
  }
  async function signOut(){
    await api('auth/logout',{});
    await init();
  }
  async function roomRequest(next:Setup){
    if(savingRoom||!stored?.self) return;
    savingRoom=true;roomError='';
    try{
      await api('room',next,'PUT',{'If-Match':stored.revision});
      configuring=false;
      session=await api<Session>('auth/session');
      if(data.username && data.username!==session.user?.username){
        await goto('/u/'+session.user!.username+(data.section==='home'?'':'/'+data.section));
      }else await reload();
    }catch(e){roomError=(e as Error).message}
    finally{savingRoom=false}
  }
  function toggleWindow(){
    if(!stored?.self) windowOverride=!config.open;
    else roomRequest({config:{...config,open:!config.open},profile:stored.profile,modules:stored.modules});
  }
  const trashed = $derived(records?.filter(r => r.deletedAt) ?? []);

  async function refresh(force = false) {
    const current = ++generation;
    busy = true;
    try {
      const response = await fetch('/api/library'+path+(force?(path?'&':'?')+'refresh=1':''),{signal:AbortSignal.timeout(20000),headers:{accept:'application/json'}});
      const body = await response.json();
      if (current !== generation) return;
      if (!response.ok) {
        if(response.status===404||response.status===401){stored=undefined;records=undefined;close();configuring=false;editing=false;roomError='Room unavailable or private.';return}
        error = body.message || 'Archive unavailable.';
        return;
      }
      covers.unavailable=body.unavailable;
      if (JSON.stringify(covers.versions) !== JSON.stringify(body.versions)) covers.versions = body.versions;
      if (JSON.stringify(records) !== JSON.stringify(body.records)) records = body.records;
      updated = new Date(body.checkedAt);
      error = '';
    } catch {
      error = 'Cannot reach the archive. Check the local server and try again.';
    } finally {
      if (current === generation) busy = false;
    }
  }

  function open(record: Release | null) { selected = record; }
  function close() { selected = undefined; }
  function saved() { close(); refresh(); }
  function toggle() { editing = !editing; trash = false; }

  afterNavigate(() => { close(); trash = false; configuring = false; });
  function readLink(){
    const match=/^#(reset|verify)=(.*)$/.exec(location.hash);
    if(!match)return;
    replaceState(location.pathname,{});
    const link:Prompt={mode:match[1] as 'reset'|'verify',token:match[2].length>4096?'':match[2]};
    if(starting||loading)incoming=link;
    else prompt=link;
  }
  onMount(() => {
    failed=new URL(location.href).searchParams.has('signin');
    readLink();
    window.addEventListener('hashchange',readLink);
    if(failed)replaceState(location.pathname,{});
    start();
    const updateIfDue = async () => {
      if(starting||busy||loading||document.hidden)return;
      try{
        const next=await api<Session>('auth/session');
        if(next.user?.id!==session.user?.id){await init();return}
        if(stored && Date.now()-(updated?.getTime()??0)>=30_000){
          if(!configuring&&!savingRoom)await reload().catch(()=>{});
          await refresh();
        }
      }catch{error='Could not check the session. Reconnect and try again.'}
    };
    const timer = setInterval(updateIfDue, 60_000);
    window.addEventListener('focus', updateIfDue);
    return () => { disposed=true;clearInterval(timer);window.removeEventListener('hashchange',readLink); window.removeEventListener('focus', updateIfDue); };
  });
</script>

<svelte:head><title>{trash ? 'Trash' : title} · Music Archive</title></svelte:head>

{#if starting}<Startup {failure} retry={start}/>{/if}
<div class="receiver" class:editing inert={starting} bind:this={receiver}>
  <div class="panel" data-wall={config.wall} data-floor={config.floor}>
    <header>
      <div class="brand"><img src="/record.svg" width="42" height="42" alt="" />Music Archive</div>
      {#if stored && !trash}<Navigation {travel} section={data.section} username={data.username} />{:else}<span></span>{/if}
      {#if stored?.self}
      <button class="hardware settings" disabled={!records || !stored.revision || savingRoom}
        onclick={() => configuring = true}><span>Settings</span></button>
      <button class="btn edit" aria-pressed={editing} onclick={toggle}>
        <i class="lamp"></i>{editing ? 'Exit edit mode' : 'Edit collection'}
      </button>
      {:else if ready && !session.user}
        <div class="guest"><span class="guest-icon"><Avatar/></span><span>Guest</span>
          <button class="btn" onclick={()=>prompt={mode:'login'}}>Sign in</button>
          <button class="btn" onclick={()=>prompt={mode:'register'}}>Create account</button>
        </div>
      {:else if session.user}
        <a class="btn" href="/">My room</a><button class="btn" onclick={signOut}>Sign out</button>
      {/if}
    </header>

    {#if editing}
      <div class="recording">
        <button class="btn" disabled={!records} onclick={() => open(null)}><Icon name="plus" />Add release</button>
        <strong><i class="lamp on"></i> Edit mode</strong>
        <button class="btn" aria-pressed={trash} onclick={() => trash = !trash}>
          <Icon name="trash" /> {trash ? 'Back to archive' : 'Trash (' + trashed.length + ')'}
        </button>
      </div>
    {/if}

    <main class:visitor={ready&&!stored&&!loading}>
      {#if roomError && !configuring}
        <div role="alert" class="notice">{roomError} <button class="link" onclick={init}>Reload room</button></div>
      {/if}
      {#if error}
        <div role="alert" class="notice">{error} {records ? 'Showing the last successful read.' : ''}
          <button class="link" disabled={busy} onclick={() => refresh(true)}>Retry</button>
        </div>
      {/if}
      {#if !stored || !records}
        {#if loading}<p class="empty" role="status">Opening archive…</p>
        {:else if ready && !stored}
          <form class="entrance" onsubmit={e=>{e.preventDefault();visitRoom()}}>
            <h1>Visit a room</h1>
            <label>Username<input required value={visit} oninput={e=>{visit=normalizeName(e.currentTarget.value);visitError=''}}
              autocapitalize="none" spellcheck="false" autocomplete="off" placeholder="Username"/></label>
            {#if visitError}<p role="alert">{visitError}</p>{/if}
            <button class="hardware"><span>Open room</span></button>
            {#if !session.user}<button type="button" class="link" onclick={()=>prompt={mode:'login'}}>Sign in to your archive</button>{/if}
          </form>
        {/if}
      {:else if editing && trash}
        <Trash records={trashed} {open} />
      {:else}
        <Room {travel} username={data.username} section={data.section} {records} {open} refresh={() => refresh(true)}
          {config} busy={savingRoom} toggle={toggleWindow} />
      {/if}
    </main>
  </div>
</div>

{#if prompt}
  {#key prompt}<AuthModal {prompt} close={()=>prompt=undefined} success={async()=>{await init()}}/>{/key}
{/if}
{#if configuring && records && stored?.self}
  <Settings {config} {records} profile={stored.profile} modules={stored.modules} save={roomRequest} error={roomError || error} busy={savingRoom}
    {updated} refreshing={busy} refresh={()=>refresh(true)}
    close={() => {configuring = false;roomError = ''}} />
{/if}
{#if selected !== undefined && records}
  <ReleaseDialog original={selected} {records} {editing} initialStatus={data.section === 'wishlist' ? 'Wishlist' : 'Owned'}
    {close} {saved} />
{/if}

<style>
  .visitor{background:linear-gradient(#0003,transparent 20%,transparent 80%,#150e053b),url('/patina.webp') center bottom/cover,#c6c1b6}
  .visitor:after{content:'';position:absolute;inset:auto 0 0;height:12cqh;pointer-events:none;border-top:20px solid #534135;background:var(--floor);box-shadow:inset 0 6px 12px #100a0445;z-index:-1}
  .entrance {margin:14dvh auto;width:min(410px,90vw);display:grid;gap:20px;padding:32px;background:var(--metal);border-inline:13px solid #634633;box-shadow:var(--join),0 15px 25px #0006}
  .entrance h1{font:italic 600 26px Georgia;color:var(--gold)}
  .guest-icon{width:36px;aspect-ratio:1}
  .guest{grid-column:span 2;color:#33302c;display:flex;align-items:center;gap:10px;font:600 13px var(--mono)}
  .receiver {height:100dvh;--base:96px}
  .panel {position:relative;isolation:isolate;background:var(--wall);height:100%;display:flex;flex-direction:column}
  main {min-height:0;flex:1;overflow:auto;scrollbar-gutter:stable;overflow-anchor:none;container-type:size}
  :global(body:has(dialog[open])) main {overflow:hidden}
  .settings {justify-self:end}
  header,.brand {display:flex;align-items:center;gap:var(--s5)}
  header {padding:12px max(3vw,calc((100vw - 1380px)/2));position:relative}
  header {min-height:80px;background:var(--silver);display:grid;grid-template-columns:1fr auto auto auto;
    box-shadow:inset 0 2px 2px #fff9,inset 0 -3px 4px #09090885,0 5px 16px #0008;z-index:2}
  .brand {color:#302f2b;font:italic 600 clamp(21px,2.2vw,32px) Georgia,serif;gap:12px;letter-spacing:-.045em;
    text-shadow:0 1px 1px #fffd;white-space:nowrap;justify-self:start}
  .brand img {filter:grayscale(1) contrast(1.3)}
  .edit {justify-self:end}
  .editing .edit {--lit:var(--red);color:#ffb4a9}
  .recording {display:grid;grid-template-columns:1fr auto 1fr;align-items:center;padding:12px var(--inset);
    background:var(--metal);box-shadow:var(--bezel);margin:0 6px}
  .recording .btn {justify-self:start;background:linear-gradient(#814d44,#522c27);color:#ffe0cd}
  .recording .btn:last-child {justify-self:end}
  strong {color:#ff7968;font:bold 16px var(--mono);letter-spacing:.14em;text-transform:uppercase;text-shadow:0 0 10px #f3322b99}
  strong .lamp {--lit:var(--red)}
  main:has(> :global(section)),main:has(.empty) {background:var(--wall)}
  main > :global(section) {margin:24px auto;width:min(94%,1220px)}
  @media(max-width:900px){
    header {min-height:74px;gap:8px}
    .brand img {width:32px;height:32px}
    .edit {padding-inline:8px;font-size:12px}
    .recording {grid-template-columns:1fr 1fr;gap:9px}
    strong {grid-row:1;grid-column:1/-1;text-align:center}
  }
  @media(max-width:660px) {
    .guest,.guest .btn{font-size:11px;gap:5px;padding-inline:5px}
    .guest-icon{width:25px}
    .guest {padding:0}
    header:has(.guest){grid-template-columns:auto auto}
    .guest{grid-column:auto}
    .brand {gap:6px;font-size:19px}
    .brand img {width:25px;height:25px}
    header {padding:9px 5px;grid-template-columns:auto auto auto;justify-content:center;gap:6px;min-height:90px}
    .brand {grid-column:1/-1;justify-self:center}
    .edit {justify-self:start}
    .settings span {padding-inline:5px;font-size:10px}
    .edit {padding-inline:6px;font-size:11px;gap:4px}
    .recording .btn {padding:0 9px;font-size:12px}
  }
</style>
