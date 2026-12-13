<script lang="ts">
  import {standard,modules,finish,type Module} from '../../room/modules.ts';
  let {list=$bindable()}:{list:Module[]}=$props();
  function move(i:number,direction:number){
    const [item]=list.splice(i,1);
    list.splice(i+direction,0,item);
  }
</script>
<h3>Installed · top to bottom</h3>
{#each list as id,i (id)}
  {@const item=modules[id]}
  <div class:silver={finish(i)==='silver'}>
    <i>{item.symbol}</i><span>{item.title}<small>{item.size}</small></span>
    {#if id==='profile'}<b>Locked</b>
    {:else}
      <button class="btn" disabled={!i} aria-label={'Move '+item.title+' up'} onclick={()=>move(i,-1)}>↑</button>
      <button class="btn" disabled={i===list.length-2} aria-label={'Move '+item.title+' down'} onclick={()=>move(i,1)}>↓</button>
      <button class="btn" aria-label={'Remove '+item.title} onclick={()=>list.splice(i,1)}>Remove</button>
    {/if}
  </div>
{/each}
{#each standard.filter(id=>!list.includes(id)) as id}
  <button class="btn" onclick={()=>list.splice(list.length-1,0,id)}>+ {modules[id].title}</button>
{/each}
<style>
  div{display:flex;align-items:center;gap:6px;padding:12px;background:var(--metal);border:4px solid #191511;box-shadow:var(--bezel);font-size:14px}
  h3{margin-bottom:16px;color:var(--gold)}
  div.silver{background:var(--silver);color:#24221e}
  i{width:76px;text-align:center;padding:12px 0;background:var(--glass);font:16px var(--mono);color:#d8ba7a}
  span{flex:1}
  small{display:block;opacity:.85}
  .btn{font-size:12px;padding:6px 10px}
  div+.btn{margin-top:16px}
  @media(max-width:600px){div{padding:6px;flex-wrap:wrap}i{display:none}.btn{padding:5px}}
</style>
