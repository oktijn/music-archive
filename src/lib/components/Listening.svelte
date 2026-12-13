<script lang="ts">
  import { untrack } from 'svelte';
  import { zone, type Listening, type Reading } from '../music/listening.ts';

  let { awake }: { awake:boolean } = $props();
  const days = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
  const date = new Intl.DateTimeFormat('en-GB',{timeZone:zone,weekday:'short',hour:'2-digit',minute:'2-digit'});
  let data = $state.raw<Listening | null>();
  let error = $state(false);
  const messages = { rate:'Rate limit reached', unavailable:'Service unavailable',
    invalid:'Unexpected response data', unexpected:'Unexpected service error' };
  const peak = $derived(Math.max(1,...(data?.days ?? [])));
  const total = (list:number[]) => {
    const mins = Math.round(list.reduce((a,b) => a+b,0)/60000);
    return Math.floor(mins/60) + 'h ' + (mins%60) + 'm';
  };

  $effect(() => {
    if (!awake) return;
    const controller = new AbortController();
    let loading = false;
    async function refresh() {
      if (!awake || loading || document.hidden) return;
      loading = true;
      try {
        const res = await fetch('/api/listening',{signal:controller.signal});
        if (!res.ok) throw new Error();
        data = await res.json();
        error = false;
      } catch {if (!controller.signal.aborted) error = true}
      finally { loading = false; }
    }
    const resume = () => {
      if (!data || error || Date.now()-data.checkedAt >= (Object.keys(data.issues).length ? 60000 : 300000)) refresh();
    };
    untrack(resume);
    const timer = setInterval(resume,60000);
    document.addEventListener('visibilitychange',resume);
    return () => {controller.abort();clearInterval(timer);document.removeEventListener('visibilitychange',resume)};
  });
</script>

{#snippet warning(key: Reading)}
  {@const issue = data?.issues[key]}
  {@const time = data?.observed[key]}
  {#if issue}
    <p role="status">{messages[issue]}{time ? ' · Last read ' + date.format(time) : ''}</p>
  {/if}
{/snippet}

<section class="instrument">
  <header><h2>Listening log</h2><span>Stats.fm · Amsterdam</span></header>
  {#if error}<p role="status">Cannot refresh the listening log.{data ? ' Showing the last readings.' : ''}</p>{/if}
  {#if data}
    <div class="dials">
      <div class="left">
        <section>
          <h3 class="eyebrow">Listening time</h3>
          {@render warning('days')}
          {#if data.days}
            <div class="legend"><span>Last week · {total(data.days.slice(0,7))}</span>
              <span>This week so far · {total(data.days.slice(7))}</span></div>
            <div class="chart">
              {#each days as day,i}
                <div>
                  {#each [i,i+7] as index}
                    {@const value = data.days[index]}
                    <i class:partial={index===data.today+7} style:height={(value ?? 0)*100/peak+'%'}
                      title={day + (index < 7 ? ' last week ' : ' this week ') + (value == null ? 'upcoming' : total([value]))}>
                      <span class="sr-only">{value == null ? 'Upcoming' : total([value])}</span>
                    </i>
                  {/each}
                  <span>{day}</span>
                </div>
              {/each}
            </div>
          {:else}<p>Daily listening totals unavailable.</p>{/if}
        </section>
        <section>
          <h3 class="eyebrow">Top genres · This week</h3>
          {@render warning('genres')}
          {#each data.genres ?? [] as genre}
            <div class="meter"><span>{genre.tag}</span>
              <div><i style:width={genre.ms*100/(data.genres?.[0]?.ms || 1)+'%'}></i></div>
              <span>{total([genre.ms])}</span>
            </div>
          {:else}<p>No weekly genre readings available.</p>{/each}
        </section>
      </div>
      <section>
        <h3 class="eyebrow">Recently played</h3>
          {@render warning('recent')}
        {#each data.recent?.slice(0,8) ?? [] as play}
          <div class="play">
            <div class="thumb">{#if play.cover}<img src={play.cover} alt="" loading="lazy" referrerpolicy="no-referrer"
              onerror={e => e.currentTarget.setAttribute('hidden','')} />{/if}</div>
            <div><strong class="truncate">{play.title}</strong><span class="truncate">{play.artist}</span></div>
            <time datetime={play.time}>{date.format(new Date(play.time))}</time>
          </div>
        {:else}<p>Recent listening history unavailable.</p>{/each}
      </section>
    </div>
  {:else if !error}<p>{data === null ? 'Set STATSFM_USERNAME to connect a listening profile.' : 'Reading Stats.fm…'}</p>{/if}
</section>

<style>
  .dials {display:grid;grid-template-columns:1fr 1fr;gap:var(--gap)}
  .left {display:grid;gap:16px}
  .dials section {min-width:0;background:var(--glass);padding:18px;border:4px solid #191a18;
    border-radius:4px;box-shadow:var(--bezel)}
  h3 {color:var(--gold);margin-bottom:13px}
  p[role=status]{color:var(--amber);font:13px var(--mono);margin-bottom:10px}
  .legend,.chart,.meter,time {font:12px var(--mono);color:var(--muted)}
  .legend {display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap}
  .legend span:first-child {color:#b4d7cb}
  .legend span:last-child {color:var(--amber)}
  .chart {margin:20px 0;height:130px;display:grid;grid-template-columns:repeat(7,1fr);
    background:repeating-linear-gradient(#a4bcaa23 0 1px,transparent 1px 25%);border-bottom:1px solid #bcae9980}
  .chart div {position:relative;display:flex;align-items:end;justify-content:center;gap:4px}
  .chart div>span {position:absolute;top:calc(100% + 7px)}
  i {display:block;background:repeating-linear-gradient(0deg,#edaf60 0 4px,#26241c 4px 6px);width:22%;max-width:22px}
  i:first-child {background:repeating-linear-gradient(0deg,#8bae9f 0 4px,#15201b 4px 6px)}
  i.partial {box-shadow:0 0 7px #ffae4859}
  .meter {display:grid;grid-template-columns:minmax(90px,31%) 1fr auto;align-items:center;gap:12px;min-height:27px}
  .meter div {background:#292c27}
  .meter i:first-child {max-width:none;height:11px;background:repeating-linear-gradient(90deg,transparent 0 4px,#10140d 4px 6px),
    linear-gradient(90deg,#79af92,#edbd71)}
  .play {display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:12px;padding:8px 0;
    border-top:var(--rule);font-size:14px}
  .play span,.play strong {display:block}
  .play span,time {color:var(--muted);font-size:12px}
  .thumb,img {width:44px;height:44px;object-fit:contain;background:#272923}
  @media(max-width:850px){.dials {grid-template-columns:minmax(0,1fr)}.dials section{padding:12px}.meter{font-size:11px;gap:6px}}
</style>
