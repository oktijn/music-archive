<script lang="ts">
  let { value }: { value: string } = $props();
  const segments: Record<string, string> = {
    '0':'abcdef','1':'bc','2':'abdeg','3':'abcdg','4':'bcfg','5':'acdfg','6':'acdefg',
    '7':'abc','8':'abcdefg','9':'abcdfg','-':'g'
  };
  const lines = [
    '3,2 5,0 17,0 19,2 17,4 5,4',
    '20,3 22,5 22,16 20,18 18,16 18,5',
    '20,20 22,22 22,33 20,35 18,33 18,22',
    '3,36 5,34 17,34 19,36 17,38 5,38',
    '2,20 4,22 4,33 2,35 0,33 0,22',
    '2,3 4,5 4,16 2,18 0,16 0,5',
    '3,19 5,17 17,17 19,19 17,21 5,21'
  ];
</script>

<span class="digits" aria-label={value}>
  {#each value as char}
    {#if char === '.'}<span>.</span>
    {:else}
      <svg viewBox="0 0 22 38" aria-hidden="true">
        {#each lines as points, i}
          <polygon {points} opacity={segments[char]?.includes('abcdefg'[i]) ? 1 : .065} />
        {/each}
      </svg>
    {/if}
  {/each}
</span>

<style>
  .digits { display:inline-flex; height: clamp(26px, 2.45vw, 36px); gap:4px; transform:skewX(-5deg);
    color:#ffb75e; filter: drop-shadow(0 0 4px #ff8f2f67); }
  svg { height:100%; fill:currentColor; min-width:0; flex-shrink:1; }
  .digits span { align-self:end; line-height: .65; font-size:26px; }
</style>
