<script lang="ts">
  const paths = {
    plus: 'M12 4v16M4 12h16',
    close: 'M5 5l14 14M19 5 5 19',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6',
    grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    list: 'M3 5h1m4 0h13M3 12h1m4 0h13M3 19h1m4 0h13',
    right: 'M3 12h17m-7-7 7 7-7 7',
    up: 'M12 21V3M5 10l7-7 7 7',
    down: 'M12 3v18m-7-7 7 7 7-7',
    filters: 'M3 7h4m4 0h10M9 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4ZM3 17h10m4 0h4m-6-2a2 2 0 1 0 0 4 2 2 0 0 0 0-4Z',
    shuffle: 'M3 6h2c6 0 7 12 13 12h3m-3 3 3-3-3-3M3 18h2c2 0 4-2 5-4m4-5c1-2 2-3 4-3h3m-3-3 3 3-3 3',
    refresh: 'M21 5v6h-6m6 0a9 9 0 1 0-2 7',
    trash: 'M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7'
  };
  let { name, size = 17 }: { name: keyof typeof paths; size?: number } = $props();
</script>

<svg width={size} height={size} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d={paths[name]} /></svg>
