<script lang="ts">
  import { signal } from './field.ts';
  import type { Player } from '../game/player.ts';

  let { player, playing }: { player:Player; playing:boolean } = $props();
  let canvas:HTMLCanvasElement;
  let width = $state(0), height = $state(0);
  const paint = signal();

  $effect(() => {
    if (!width || !height) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = Math.min(2, devicePixelRatio);
    canvas.width = width*dpr;
    canvas.height = height*dpr;
    ctx.scale(dpr,dpr);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0, last = 0, visible = false;
    function draw(now:number) {
      if (now-last >= 32) {
        paint(ctx!,width,height,now/1000,playing ? player.analyser : undefined);
        last = now;
      }
      frame = requestAnimationFrame(draw);
    }
    function sync() {
      cancelAnimationFrame(frame);
      if (visible && !document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
    }
    const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
    observer.observe(canvas);
    paint(ctx,width,height,3);
    document.addEventListener('visibilitychange',sync);
    reduced.addEventListener('change',sync);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.removeEventListener('visibilitychange',sync);
      reduced.removeEventListener('change',sync);
    };
  });
</script>

<div class="scope">
  <div class="legend"><span>Vector display</span><span class="push">{playing ? 'Audio input' : 'Idle sweep'}</span></div>
  <canvas bind:this={canvas} bind:clientWidth={width} bind:clientHeight={height} aria-hidden="true"></canvas>
  <div class="scale"></div>
  <div class="legend">{#each [0,10,20,30,40,50,60,70,80,90,100] as tick}<span>{tick}</span>{/each}</div>
</div>

<style>
  .scope {position:relative;display:flex;flex-direction:column;min-height:320px;flex:1;
    background:linear-gradient(90deg,#b3e3ad10 1px,transparent 1px) center / 32px 32px,
      linear-gradient(#b3e3ad10 1px,transparent 1px) center / 32px 32px,
      radial-gradient(ellipse at 42% 42%,#183833,#0c1919 62%,#070d0e);
    box-shadow:inset 0 0 55px #000b;border-radius:4px;padding:18px 22px 10px;overflow:hidden}
  .scope:after {pointer-events:none;position:absolute;inset:0;content:'';
    background:linear-gradient(151deg,#d9f0e410,transparent 32% 67%,#cedfe306),
      repeating-linear-gradient(transparent 0 2px,#0002 3px)}
  canvas {width:100%;height:0;min-height:0;flex:1}
  .legend {display:flex;justify-content:space-between;font:11px var(--mono);letter-spacing:.1em;
    color:#abcfba;text-transform:uppercase}
  .scale {height:13px;margin:0 6px 6px;background:
    repeating-linear-gradient(90deg,#b7d2a8aa 0 1px,transparent 1px 10%),
    repeating-linear-gradient(90deg,#b7d2a875 0 1px,transparent 1px 2%) bottom/100% 6px no-repeat}
  @media(max-width:600px){.scope{min-height:230px;padding:14px}.legend{font-size:9px}}
</style>
