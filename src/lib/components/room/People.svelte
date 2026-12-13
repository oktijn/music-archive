<script lang="ts">
  import {onMount} from 'svelte';
  import {api,platform} from '../platform.ts';
  let {list}:{list:'followers'|'following'|'blocked'}=$props();
  const app=platform();
  let people=$state<string[]>([]),busy=$state(false),more=$state(false),message=$state('');
  async function load(unblock?:string){
    busy=true;message='';
    try{
      if(unblock){
        await api('social',{action:'block',username:unblock,on:false});
        people=[];
      }
      const rows=await api<{username:string}[]>('social?'+new URLSearchParams({list,room:app.room.profile.username,after:people.at(-1)??''}));
      people.push(...rows.slice(0,20).map(p=>p.username));
      more=rows.length>20;
    }catch(e){message=(e as Error).message}
    finally{busy=false}
  }
  onMount(()=>{void load()});
</script>
{#each people as name}
  <p>{#if list==='blocked'}@{name} <button class="link" disabled={busy} onclick={()=>load(name)}>Unblock</button>
    {:else}<a href={'/u/'+name}>@{name} →</a>{/if}</p>
{:else}
  {#if !message && !busy}<p>No visible accounts.</p>{/if}
{/each}
{#if busy}<p>Loading…</p>
{:else if more}<button class="link" onclick={()=>load()}>Show more</button>{/if}
{#if message}<p role="alert">{message}</p>{/if}
<style>p{margin:4px 0;overflow-wrap:anywhere}a{display:block;color:var(--gold);padding:7px 0;border-bottom:var(--rule)}</style>
