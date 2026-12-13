<script lang="ts">
  // Leaf tips, bend and breadth in the local drawing plane.
  const leaves = [
    [208,12,-28,32],[114,40,-68,34],[315,36,45,33],[256,132,22,44],
    [28,111,-66,40],[388,177,73,45],[310,220,-55,41],[180,189,-27,38],
    [4,278,-120,48],[84,211,-88,44],[382,348,85,54],[141,280,-55,41],
    [275,336,83,42],[45,411,-70,47],[366,437,80,40],[212,295,54,36]
  ];
</script>

<svg viewBox="0 0 400 516" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="frond" x1="0" x2="1" y1="0" y2=".12">
      <stop stop-color="#1b271a"/><stop offset=".35" stop-color="#576943"/>
      <stop offset=".6" stop-color="#34472c"/><stop offset="1" stop-color="#19251a"/>
    </linearGradient>
  </defs>
  {#each leaves as [x,y,bend,w],i}
    {@const ax = 196 + (i*37)%29}
    {@const bx = ax + bend * .32}
    {@const by = (y + 496)*.5}
    {@const cx = (x+bx)*.5}
    {@const cy = y-32}
    <path d="M {ax} 512 Q {ax} {by+68} {bx} {by}" fill="none" stroke="#42432c" stroke-width="4" />
    <path d="M {bx} {by} Q {cx-w} {cy} {x} {y} Q {cx+w} {cy+42} {bx} {by}"
      fill="url(#frond)" opacity={.88 + i%3*.06} stroke="#283021" />
    <path d="M {bx} {by} Q {cx} {cy+19} {x} {y}" fill="none" stroke="#a3a877" opacity=".46" />
  {/each}
</svg>

<style>
  svg {position:absolute;width:100%;height:78%;left:0;top:0}
</style>
