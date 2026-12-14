<script lang="ts">
  import type {Account as Profile} from '../../room/account.ts';
  import Security from './Security.svelte';

  let {profile = $bindable(), reading = $bindable(false)}:{profile:Profile;reading:boolean} = $props();
  let error = $state('');

  async function pick(file?:File) {
    if (!file) return;
    error = '';
    if (!['image/jpeg','image/webp','image/png'].includes(file.type) || file.size > 2*1024*1024) {
      error = 'Choose a JPEG, PNG or WebP of at most 2 MiB.';
      return;
    }
    reading = true;
    try {
      const reader = new FileReader();
      const data = await new Promise<string>((resolve,reject) => {
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const image = new Image();
      image.src = data;
      await image.decode();
      if (image.naturalHeight * image.naturalWidth > 36_000_000) throw new Error();
      profile.picture = data;
    } catch {error='Choose a readable picture up to 36 megapixels.';}
    finally {reading=false;}
  }
</script>

<section>
  <div class="portrait">
    {#if profile.picture}<img src={profile.picture} alt="Profile preview"/>
    {:else}{(profile.displayName.trim()||profile.username).slice(0,1).toUpperCase() || '—'}{/if}
  </div>
  <div>
    <h3>Profile</h3>
    <label>Username<input minlength="3" maxlength="30" bind:value={profile.username} autocomplete="off"/></label>
    <p>3–30 letters, numbers or underscores. Changing your username changes your room link.</p>
    <label>Display name<input maxlength="64" autocomplete="off" bind:value={profile.displayName}/></label>
    <label>Profile picture · JPEG, PNG or WebP · 2 MiB
      <input type="file" accept="image/jpeg,image/png,image/webp" disabled={reading}
        onchange={e=>{pick(e.currentTarget.files?.[0]);e.currentTarget.value=''}}/>
    </label>
    {#if profile.picture}
      <button class="link" disabled={reading} onclick={()=>{profile.picture=null;error=''}}>Remove picture</button>
    {/if}
    {#if error}<p role="alert">{error}</p>{/if}
  </div>
</section>
<label>Profile description · Markdown
  <textarea rows="4" maxlength="2500" bind:value={profile.bio} placeholder="**Listening to** … [website](https://…)"></textarea>
</label>
<label>Private Stats.fm username · optional<input maxlength="64" bind:value={profile.statsUser}/></label>
<h3>Privacy</h3>
<label class="check"><input type="checkbox" bind:checked={profile.private}/>Private room · only me</label>
<p>When off, anyone with your link or username can visit. An unlisted room is not private.</p>
<label class="check"><input type="checkbox" bind:checked={profile.followers}/>Visitors can see my followers</label>
<label class="check"><input type="checkbox" bind:checked={profile.following}/>Visitors can see who I follow</label>
<Security/>
<style>
  textarea{height:auto;min-height:110px;resize:vertical;line-height:1.55}
  .check{display:flex;align-items:center;gap:8px}.check input{width:18px;height:18px}
  section {display:flex;align-items:center;gap:32px;flex-wrap:wrap;justify-content:center;padding:24px 0}
  section>div:last-child {width:min(100%,395px);min-width:0}
  .portrait {width:156px;aspect-ratio:1;display:grid;place-items:center;background:var(--glass);
    border:5px solid #736956;box-shadow:var(--bezel);font:italic 600 60px Georgia;color:var(--gold)}
  img {width:100%;height:100%;object-fit:contain;min-height:0}
  h3 {color:var(--gold)}
  label {margin:16px 0}
  p {color:var(--muted);font-size:14px}
  input[type=file] {height:auto;padding:10px;font-size:13px}
</style>
