<script lang="ts">
  import portrait from '../../../assets/ui/pfp.png';
  let {picture=null,alt=''}:{picture?:string|null;alt?:string}=$props();
  let failed=$state<string|null>(null);
</script>

<img src={picture&&picture!==failed?picture:portrait} {alt} onerror={()=>failed=picture}/>
<style>
  img{display:block;width:100%;height:100%;object-fit:contain}
</style>
