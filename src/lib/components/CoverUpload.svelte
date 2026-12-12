<script lang="ts">
  import { untrack } from 'svelte';
  import { getArtwork } from './artwork.svelte.ts';
  let { id, busy = $bindable(), done }: { id: string; busy: boolean; done: () => void } = $props();

  const cache = getArtwork();
  const target = untrack(() => cache.url(id));
  let file = $state<File>();
  let error = $state('');
  let preview = $state('');
  $effect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    preview = url;
    return () => URL.revokeObjectURL(url);
  });

  function select(input: HTMLInputElement) {
    file = undefined;
    error = '';
    const image = input.files?.[0];
    if (!image) return;
    if (image.size > 12 * 1024 * 1024 || !['image/png','image/webp','image/jpeg'].includes(image.type)) {
      error = 'Choose a JPEG, PNG or WebP up to 12 MB.';
      return;
    }
    file = image;
  }

  async function upload() {
    if (!file || busy) return;
    busy = true;
    error = '';
    try {
      const res = await fetch(target, { method: 'POST', body: file });
      const result = await res.json();
      if (!res.ok) {
        error = result.message;
        return;
      }
      cache.versions = { ...cache.versions, [id]: result.version };
      done();
    } catch {
      error = 'Could not verify the upload. Check the connection and try again.';
    } finally {
      busy = false;
    }
  }
</script>

<p>Choose a JPEG, PNG or WebP up to 12 MB. This local cover takes precedence over the shared artwork URL.</p>
<label>Cover image <input type="file" accept="image/jpeg,image/png,image/webp" onchange={e => select(e.currentTarget)} /></label>
{#if file && preview}
  <img src={preview} alt="New cover preview" onerror={() => { error = 'Cannot decode this image.'; file = undefined; }} />
{/if}
{#if error}<p class="notice" role="alert">{error}</p>{/if}
<button class="btn primary" disabled={!file || busy} onclick={upload}>Save cover</button>

<style>
  p { margin-bottom:16px; }
  input { height:auto; padding:9px; }
  img { display:block; max-width:100%; max-height:40vh; margin:18px auto; }
  button { margin-top:16px; }
</style>
