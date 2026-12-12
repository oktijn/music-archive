<script lang="ts">
  import { groupArchive, type Grouping } from '../../music/groups.ts';
  import type { Release } from '../../music/release.ts';
  import { layout, paint } from './orbits.ts';

  let { records }: { records: Release[] } = $props();
  const options: Grouping[] = ['decade','genre','style'];
  let by = $state<Grouping>('decade');
  let canvas: HTMLCanvasElement;
  let width = $state(0), height = $state(0);
  let elapsed = 0;
  let paused = $state(false);
  const model = $derived(groupArchive(records, by));

  $effect(() => {
    if (!width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);
    const groups = layout(model.groups, width, height);
    const missing = model.unknown;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const stop = paused;
    let visible = true;
    let frame = 0, last = 0;
    const render = () => paint(ctx, groups, missing, elapsed, width, height);
    function draw(now: number) {
      if (now - last >= 32) {
        elapsed += Math.min(60, now - last) / 1000;
        render();
        last = now;
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (!reduced.matches && !stop && visible && !document.hidden) frame = requestAnimationFrame(draw);
    }
    render();
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(canvas);
    reduced.addEventListener('change', sync);
    document.addEventListener('visibilitychange', sync);
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', sync);
      cancelAnimationFrame(frame);
    };
  });
</script>

<section>
  <div class="scope-head">
    <h2 class="eyebrow">Archive map</h2>
    <div class="switches">
      {#each options as option}
        <button class="btn" aria-pressed={by === option} onclick={() => by = option}>{option}</button>
      {/each}
    </div>
  </div>
  <div class="scope">
    <div class="readout">
      <span>{records.length} releases</span>
      <span class="push">{by === 'decade' ? 'Release decade' : 'First listed ' + by}</span>
    </div>
    <canvas bind:this={canvas} bind:clientWidth={width} bind:clientHeight={height}
      aria-label={'Archive grouped by ' + by}>
      {model.groups.map(g => g.label + ' ' + g.members.length).join(', ')}
    </canvas>
    <div class="readout legend">
      <span>● Owned</span><span>○ Wishlist</span>
      {#if model.unknown.length}<span class="missing">· {model.unknown.length} untagged</span>{/if}
      <button class="push pause" aria-label={paused ? 'Play motion' : 'Pause motion'} onclick={() => paused = !paused}>
        {paused ? '▶' : 'Ⅱ'}
      </button>
    </div>
    {#if !records.length}<p class="empty">Add a release to light up the map.</p>{/if}
  </div>
</section>

<style>
  section { min-width: 0; }
  .scope-head, .switches, .readout { display:flex; align-items:center; gap:12px; }
  .scope-head { height:38px; justify-content:space-between; margin-bottom:13px; }
  .switches { gap:3px; }
  .btn { min-height:30px; text-transform:capitalize; font-size:12px; padding:0 12px; }
  .scope { height:var(--scope-height); position:relative; border: 5px solid #131414; border-radius: 7px;
    background: linear-gradient(90deg, #7d978a10 1px, transparent 1px) center / 32px 32px,
      linear-gradient(#7d978a10 1px,transparent 1px) center / 32px 32px,
      radial-gradient(ellipse at 45% 45%, #142221, #0b1414 70%, #080c0d);
    box-shadow: var(--bezel), inset 0 0 45px #000b; display:flex; flex-direction:column; }
  .scope::after { pointer-events:none; position:absolute; inset:0; content:'';
    background: linear-gradient(155deg,#d9f0e410,transparent 32% 67%,#cedfe306),
      repeating-linear-gradient(transparent 0 2px,#0001 3px); }
  .scope::before { content:''; pointer-events:none; position:absolute; inset: 44px 9px;
    background:repeating-linear-gradient(#a6c8b96b 0 1px,transparent 1px 9px) left/5px 100% no-repeat,
      repeating-linear-gradient(#a6c8b96b 0 1px,transparent 1px 9px) right/5px 100% no-repeat; }
  canvas { display:block; width:calc(100% - 34px); margin-inline:auto; height:0; flex:1; min-height:0; }
  .readout { margin: 0 15px; height:40px; font: 12px var(--mono); letter-spacing:.06em;
    text-transform:uppercase; color:#b5cbc0; }
  .legend { gap:20px; font-size:11px; }
  .legend span:first-child { color:#f1dbb9; }
  .missing { color:#a0aba6; }
  .pause { width:32px; height:26px; border:1px solid #abc4b54a; border-radius:2px; }
  .empty { position:absolute; inset:40% 0 auto; text-align:center; }
  @media(max-width:540px) {
    .scope-head { flex-wrap:wrap; height:auto; }
    .btn { padding-inline:8px; }
    .readout { font-size:10px; letter-spacing:0; gap:9px; margin:0 9px; }
    .scope { height: 525px; }
    .legend { flex-wrap:wrap; }
    .pause { width:24px; }
  }
  @media(prefers-reduced-motion:reduce) { .pause { display:none; } }
</style>
