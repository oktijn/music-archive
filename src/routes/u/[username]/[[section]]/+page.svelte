<script lang="ts">
  import Archive from '#lib/components/Archive.svelte';
  import type {PageProps} from './$types';
  let {data}:PageProps=$props();
</script>
{#key data.username}<Archive {data}/>{/key}
