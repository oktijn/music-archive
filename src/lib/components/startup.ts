import {tick} from 'svelte';

function background(url:string){
  const image=new Image();
  image.src=url;
  return image.decode();
}

async function prepare(root:HTMLElement){
  await tick();
  const sources=new Set<string>();
  for(const node of root.querySelectorAll('header,.panel,.visitor,.floor,.wall,.rack')){
    for(const match of getComputedStyle(node).backgroundImage.matchAll(/url\("([^"]+)"\)/g)){
      if(new URL(match[1]).origin===location.origin)sources.add(match[1]);
    }
  }
  const images=root.querySelectorAll<HTMLImageElement>('header img, .portrait img, img[src^="/interior/"]');
  async function decode(img:HTMLImageElement){
    try{await img.decode()}
    catch(e){
      // A broken profile picture is replaced by Avatar and must not block room access.
      if(!img.closest('.portrait,.guest-icon'))throw e;
    }
  }
  await Promise.all([document.fonts.ready,...Array.from(sources,background),...Array.from(images,decode)]);
  // ResizeObserver measures the final cabinet sizes and the camera settles on the next paint.
  await new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
}

export async function roomReady(root:HTMLElement){
  let timer:number|undefined;
  const timeout=new Promise<void>((_,reject)=>{timer=window.setTimeout(reject,15000)});
  try{await Promise.race([prepare(root),timeout])}
  finally{clearTimeout(timer)}
}
