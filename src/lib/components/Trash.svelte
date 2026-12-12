<script lang="ts">
  import { displayDate, daysLeft, type Release } from '../music/release.ts';
  import Artwork from './Artwork.svelte';
  let { records, open }: { records: Release[]; open: (r: Release) => void } = $props();
</script>

<section>
  <h1>Trash</h1>
  <p>Open a release to restore it or permanently delete it. Recovery is available for 30 days.</p>
  {#each records as release (release.id)}
    <button onclick={() => open(release)}>
      <Artwork {release} />
      <span><strong>{release.title}</strong><br />{release.artist} · {release.format}</span>
      <span>Deleted {displayDate(release.deletedAt!)}<br />{daysLeft(release.deletedAt!)} days left</span>
    </button>
  {:else}
    <p class="empty">Trash is empty.</p>
  {/each}
</section>

<style>
  section { padding: var(--inset); }
  p { color: var(--muted); margin: 12px 0 20px; }
  button { width:100%; display:grid; grid-template-columns:60px 1fr auto; text-align:left;
    border-top: var(--rule); align-items:center; padding: 12px 0; gap: 14px; }
  button:hover strong { color:var(--amber); }
  button span:last-child { font:12px/1.6 var(--mono); color:var(--muted); }
  @media(max-width:560px) {
    button { grid-template-columns:56px 1fr; }
    button span:last-child { grid-column:2; }
  }
</style>
