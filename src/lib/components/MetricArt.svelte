<script lang="ts">
  let { index }: { index: number } = $props();
</script>

<svg viewBox="0 0 56 52" width="54" height="50" fill="none" stroke="currentColor"
  stroke-linejoin="round" stroke-linecap="round" stroke-width="1.6" aria-hidden="true">
  {#if index === 0}
    <circle cx="33" cy="24" r="20" fill="var(--accent)"/>
    <circle cx="33" cy="24" r="7" fill="var(--paper)"/>
    <circle cx="33" cy="24" r="1" fill="currentColor"/>
    <path d="M37 9a16 16 0 0 1 11 11M37 13a12 12 0 0 1 7 7"/>
    <path d="M3 15h30v32H3z" fill="var(--surface)"/>
    <path d="M7 39V19h22M7 43h11"/>
  {:else if index === 1}
    <circle cx="36" cy="16" r="10" fill="var(--accent)"/>
    <path d="M19 43c0-11 6-16 17-16s16 5 16 16z" fill="var(--accent)"/>
    <circle cx="20" cy="18" r="10" fill="var(--surface)"/>
    <path d="M3 46c0-11 6-17 17-17s17 6 17 17z" fill="var(--surface)"/>
    <path d="M8 41q2-6 7-7"/>
  {:else if index === 2}
    <path d="M5 33 32 6l16 1 2 17-27 26z" fill="var(--accent)"/>
    <path d="M3 28 26 5h18v18L21 46z" fill="var(--surface)"/>
    <circle cx="37" cy="12" r="2.4" fill="var(--accent)"/>
    <path d="M38 11C39-2 59 3 48 13l-4 3"/>
    <g transform="rotate(-45 21 27)" stroke-width="2">
      <path d="M27 21a7 7 0 1 0 0 12M14 25h10M14 29h9"/>
    </g>
  {:else}
    <path d="m5 7 36-4 4 38-36 4z" fill="var(--accent)"/>
    <path d="M11 10h38v38H11z" fill="var(--surface)"/>
    <path d="M30 39 20 29c-6-8 4-15 10-7 6-8 16-1 10 7z" fill="var(--accent)"/>
  {/if}
</svg>

<style>
  svg { flex: none; }
  @media(max-width: 1050px) { svg { width: 40px; } }
  @media(max-width: 790px) { svg { display: none; } }
  @media(min-width: 440px) and (max-width: 620px) { svg { display: block; width: 32px; } }
</style>
