<script lang="ts">
  import { summary, type Release } from '../music/release.ts';
  import Digits from './display/Digits.svelte';
  import Scope from './display/Scope.svelte';
  import Game from './game/Game.svelte';
  import Listening from './Listening.svelte';
  import Completion from './Completion.svelte';

  let { records, refresh, awake }: { awake:boolean; records:Release[]; refresh:()=>Promise<void> } = $props();
  import {platform} from './platform.ts';
  import {finish,mounted} from '../room/modules.ts';
  import Identity from './room/Identity.svelte';
  import Bio from './room/Bio.svelte';
  const app=platform();
  const stats = $derived(summary(records));
  const meters = $derived([
    ['Owned releases',String(stats.owned.length)],['Unique artists',String(stats.artists)],
    ['Est. value · EUR',stats.total === null ? '---' : stats.total.toFixed(2)],['Wishlist items',String(stats.wishlist.length)]
  ]);
</script>

<h1 class="sr-only">Music Archive</h1>
<div class="rack">
  {#each app.room.modules as id,i (id)}
  <div class="unit" class:silver={finish(i)==='silver'} class:mounted={mounted(i)}>
    {#if id==='vector'}<div class="amplifier"><Scope/></div>
    {:else if id==='listening'}{#key app.room.profile.statsUser}<Listening {awake}/>{/key}
    {:else if id==='game'}<Game records={stats.active}/>
    {:else if id==='notes'}<Completion {records} {refresh}/>
    {:else}
    <div class="amplifier">
    <Identity/>
    <section class="meters" aria-label="Archive summary">
      {#each meters as [label,value],i}
        {#if i!==2||app.room.self}<div class="meter">
          <h2 class="eyebrow">{label}</h2>
          <div class="amount">
            <Digits {value}/>
            {#if i === 2 && stats.valued < stats.owned.length}
              <small>{stats.valued ? stats.valued + '/' + stats.owned.length + ' valued' : 'Unvalued'}</small>
            {/if}
          </div>
        </div>{/if}
      {/each}
    </section>
    {#if app.room.profile.bio}<Bio value={app.room.profile.bio}/>{/if}
    </div>
    {/if}
  </div>
  {/each}
</div>

<style>
  .rack {position:relative;width:min(100%,1250px);margin:0 auto 34px;padding-inline:clamp(12px,2.1vw,32px);border-radius:5px;
    background:var(--timber);box-shadow:var(--join),0 20px 36px #000b}
  .rack:before,.rack:after {content:'';position:absolute;top:100%;left:5%;width:10%;height:34px;
    background:linear-gradient(#000c,transparent 45%),linear-gradient(90deg,#111,#858583 15%,#d1cdc0 32%,#575654 70%,#181716);
    border-block:5px solid #1b1a1a;border-radius:0 0 6px 6px;box-shadow:0 4px 7px #000b}
  .rack:after {left:auto;right:5%}
  .amplifier,.rack :global(.instrument) {position:relative;padding:var(--inset);background:var(--metal);
    box-shadow:inset 0 2px 2px #fff9,inset 0 -3px 4px #09090885,0 1px 5px 2px #0e0b07bb}
  .rack :global(.mounted)::before,.rack :global(.mounted)::after {
    content:'';position:absolute;inset:calc(var(--inset)*.33) auto auto calc(var(--inset)*.33);
    width:calc(100% - var(--inset)*.66);height:10px;pointer-events:none;
    --head:radial-gradient(circle,transparent 4px,#171813 4.5px 5px,transparent 5px);
    --slot:linear-gradient(125deg,#d2cec5,#999584 42%,#353534 43% 55%,#ddd9cf 56%,#7b796f);
    background:var(--head) left,var(--head) right,var(--slot) left,var(--slot) right;
    background-repeat:no-repeat;background-size:10px 10px;
    mask:radial-gradient(circle,#000 5px,transparent 5px) left/10px 10px no-repeat,
      radial-gradient(circle,#000 5px,transparent 5px) right/10px 10px no-repeat}
  .rack :global(.mounted)::after {top:auto;bottom:calc(var(--inset)*.33);transform:scaleX(-1)}
  .meters {background:var(--glass);display:grid;grid-template-columns:repeat(4,minmax(0,1fr));
    box-shadow:var(--bezel);border-radius:5px;border:5px solid #252423}
  .meter {padding:15px clamp(13px,2vw,30px);position:relative}
  .meter + .meter:before {content:'';position:absolute;width:1px;background:#fff2;left:0;inset-block:17px}
  .meter h2 {font-size:11px;color:#d5c9b2;letter-spacing:.14em}
  .amount {display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:8px}
  small {font:11px var(--mono);color:#c3b39d}
  .unit{position:relative}
  .silver :global(.instrument>p),.silver :global(.work form h3),.silver :global(.work form>p),.silver :global(.work form label){color:#292723}
  .silver :global(.work form label input){color:var(--ivory)}
  .unit+.unit{border-top:10px solid #141210}
  .silver{--face-text:#292723}
  .silver .amplifier,.silver :global(.instrument){background:var(--silver)}
  .meters:has(.meter:nth-child(3):last-child){grid-template-columns:repeat(3,minmax(0,1fr))}
  .unit:not(.silver) :global(.game .score),.unit:not(.silver) :global(.game>p){color:var(--gold);text-shadow:none}
  .rack :global(.instrument header) {display:flex;align-items:center;justify-content:space-between;gap:12px;
    margin-bottom:18px;color:var(--gold);text-shadow:0 2px 1px #060706}
  .rack :global(.instrument header h2) {font:italic 600 23px Georgia,serif}
  .rack :global(.instrument header span) {font:12px var(--mono);color:var(--muted);text-align:right}
  .rack .silver :global(.instrument header h2),.rack .silver :global(.instrument header span) {color:#302d27;text-shadow:0 1px #fff9}
  @media(max-width:700px){
    .rack {padding-inline:7px}
    .meters,.meters:has(.meter:nth-child(3):last-child) {grid-template-columns:repeat(2,minmax(0,1fr))}
    .meter {padding:12px}
    .meter h2 {font-size:10px;letter-spacing:.08em}
    .meter:nth-child(3):before {display:none}
    .meter:nth-child(n+3){border-top:var(--rule)}
    .amount {gap:3px}
    small {font-size:10px}
  }
</style>
