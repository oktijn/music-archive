<script lang="ts">
  import type { Release } from '../music/release.ts';
  import { lightText, hashName } from '../music/color.ts';
  import { getArtwork } from './artwork.svelte.ts';
  import { untrack } from 'svelte';

  let { release, width, tall, active, gap, match, preview, open }: {
    release: Release; width: number; gap: number; match: boolean | undefined; tall: boolean; active: boolean;
    preview: (node: HTMLElement) => void; open: () => void;
  } = $props();

  const cache = getArtwork();
  const fallback = [[40,39,39],[214,205,172],[66,86,96],[118,71,56],[198,170,102],[65,72,48]];
  const hash = $derived(hashName(release.id));
  const color = $derived(cache.colors.get(cache.url(release.id)) ?? fallback[hash % fallback.length]);
  const font = $derived(['Arial', 'Georgia', 'var(--mono)', 'Arial Narrow'][hash % 4]);
  const length = $derived(release.artist.length + release.title.length);
  const size = $derived(Math.min(tall ? 14 : 12, Math.max(9, (tall ? 530 : 334) / length)));
  let node: HTMLButtonElement;
  let touch = false;
  let hover: ReturnType<typeof setTimeout>;
  let visible = $state(false);

  $effect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) { visible = true; observer.disconnect(); }
    }, { rootMargin: '220px' });
    observer.observe(node);
    return () => { observer.disconnect(); clearTimeout(hover); };
  });
  $effect(() => {
    const row = release;
    const key = cache.url(row.id);
    if (visible && key) untrack(() => cache.palette(row));
  });
</script>

<button bind:this={node} class="spine" class:active class:tall class:slant={gap > 0} class:dim={match === false} class:hit={match === true} style:margin-left={gap + 'px'}
  aria-label={release.artist + ' — ' + release.title + ', ' + (release.format ?? 'unknown format')}
  style:width={width + 'px'} style:--paint={'rgb(' + color.join(',') + ')'}
  style:--type={font} style:--size={size + 'px'} style:color={lightText(color) ? '#fffaeb' : '#121210'}
  onpointerenter={e => { if (e.pointerType === 'mouse') hover = setTimeout(() => preview(node), 85); }}
  onpointerleave={() => clearTimeout(hover)}
  onpointerdown={e => touch = e.pointerType === 'touch'}
  onfocus={() => { if (node.matches(':focus-visible')) preview(node); }}
  onkeydown={e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      const neighbor = e.key === 'ArrowLeft' ? node.previousElementSibling : node.nextElementSibling;
      if (neighbor instanceof HTMLButtonElement) neighbor.focus();
    }
  }}
  onclick={e => { if (touch && e.detail && !active) preview(node); else open(); }}>
  <span class="printing">
    <i class="stripe"></i>
    <span class="text"><b>{release.artist}</b> {release.title}</span>
    <i class="stamp">{hash % 2 ? '◉' : '▥'}</i>
  </span>
</button>

<style>
  .spine { flex: none; position: relative; height: var(--height); padding: 5px 3px; border-radius: 2px;
    background: linear-gradient(90deg, #000b, #aaa7 9%, #ddd9 13%, #484948 18%, #333 85%, #aaa 94%, #222);
    border-right: 1px solid #000c; box-shadow: inset 0 2px 3px #fff6, inset 0 -3px 4px #000b, 2px 1px 5px #0006; }
  .spine::after { content: ''; pointer-events: none; position: absolute; inset: 0;
    background: linear-gradient(90deg,#0004, #fff4 12%, transparent 28% 78%, #fff2 91%,#0007),
      linear-gradient(#0005, transparent 9%, #fff1 42%,transparent 43% 93%,#0004); }
  .printing { background: var(--paint); width: 100%; height: 100%; display: flex; flex-direction: column;
    align-items: center; gap: 7px; padding: 7px 0; overflow: hidden; box-shadow: inset 0 0 2px #0007; }
  .text { font: var(--size)/1 var(--type); writing-mode: vertical-rl; white-space: nowrap;
    overflow: hidden; text-overflow: ellipsis; flex: 1; text-align: left; }
  b { font-weight: 800; margin-bottom: 5px; }
  .spine:nth-child(3n) b { text-transform: uppercase; }
  .spine:nth-child(5n) .text { transform: rotate(180deg); }
  .stripe { height: 3px; width: 75%; border-block: 1px solid; opacity: .8; }
  .stamp { font: 12px Arial; }
  .tall { padding: 0; border-radius: 1px; border-right-width: 2px; }
  .tall::after { background: linear-gradient(90deg,#0008,#fff2 9%,transparent 18% 77%,#0008),
    linear-gradient(#0006,transparent 15% 92%,#0006); }
  .spine { transition:filter .25s, box-shadow .22s; transform-origin:bottom center }
  .slant { transform:rotate(-2.6deg) }
  .slant.tall { transform:rotate(-1.65deg) }
  .dim:not(:focus-visible) { filter: brightness(.38) saturate(.5) }
  .spine.hit { z-index:1; filter:brightness(1.15); box-shadow:0 -4px 14px #ffcd73,0 0 0 1px #ffdb88 }
  .spine.active { background:linear-gradient(90deg,#000d,#04030370 55%,#000c);
    box-shadow:inset 0 8px 18px #000b; filter:none; border:none; transform:none }
  .active .printing,.active::after { visibility:hidden }
</style>
