import {destination} from '../../room/navigation.ts';

export function spacing(width:number,unit:number,spans:number[]){
  const gaps=spans.map(n=>Math.ceil(n*unit)+Math.max(34,width*.07));
  const places=[0,width+gaps[1],width*2+gaps[1]+gaps[2]];
  const slots=[-gaps[0]/2,width+gaps[1]/2,places[1]+width+gaps[2]/2,places[2]+width+gaps[3]/2];
  return {places,slots,left:-width/2-gaps[0],right:places[2]+width/2+gaps[3]};
}

export function overview(view:number,height:number,tallest:number,left:number,right:number){
  const scale=Math.max(view<700 ? .47 : .32,Math.min(.86,view/(right-left),height/tallest));
  const half=Math.min(view/scale,right-left)/2;
  return {scale,center:(left+right)/2,min:left+half,max:right-half};
}

export function camera(room:HTMLElement,world:HTMLElement,navigate:(i:number)=>void,learned:()=>void){
  const screen=room.parentElement!;
  const objects=Array.from(world.querySelectorAll<HTMLElement>('[data-station]'));
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const events=new AbortController();
  const options={signal:events.signal};
  let index=0,spans:number[]=[];
  let layout=spacing(0,0,[0,0,0,0]),wide=overview(1,1,1,0,1);
  let x=0,scale=1,minimum=0,bottom=0,frame=0,moving=false;
  let drag:{id:number;start:number;top:number;origin:number;active:boolean}|undefined;
  let edge=0,last=0;
  let suppress=false;

  function paint(){
    world.style.transform='translate3d('+(-x*scale)+'px,0,0) scale('+scale+')';
  }
  function pan(value:number){
    x=Math.max(wide.min,Math.min(wide.max,value));
    paint();
  }
  function clamp(){
    if(!moving && screen.scrollTop<Math.round(minimum))screen.scrollTop=Math.round(minimum);
  }
  function measure(){
    const atBottom=bottom-screen.scrollTop<3;
    const style=getComputedStyle(room);
    const unit=Math.min(screen.clientWidth*.315,480);
    room.style.setProperty('--unit',unit+'px');
    layout=spacing(world.offsetWidth,unit,spans);
    layout.places.forEach((value,i)=>room.style.setProperty('--at-'+i,value+'px'));
    layout.slots.forEach((value,i)=>room.style.setProperty('--gap-'+i,value+'px'));
    const height=screen.clientHeight;
    const foot=parseFloat(style.paddingBottom);
    const head=parseFloat(style.paddingTop);
    bottom=Math.max(0,screen.scrollHeight-height);
    const maxHeight=Math.max(world.offsetHeight,unit*2.35);
    wide=overview(screen.clientWidth,height,maxHeight+head+foot,layout.left,layout.right);
    const visible=index<0?(maxHeight+foot+head)*wide.scale:objects[index].offsetHeight+head+foot;
    minimum=Math.max(0,bottom-Math.max(0,visible-height));
    if(!moving){
      scale=index<0?wide.scale:1;
      if(index<0)pan(x);
      else{x=layout.places[index];paint()}
      if(atBottom)screen.scrollTop=bottom;
      clamp();
    }
  }
  function finish(){
    moving=false;
    screen.style.removeProperty('overflow');
    screen.scrollTop=bottom;
    clamp();
  }
  function travel(next:number,instant=false){
    cancelAnimationFrame(frame);
    edge=0;drag=undefined;room.classList.remove('dragging');
    const startX=x,startY=screen.scrollTop,initial=scale,start=performance.now();
    const between=index!==-1&&next!==-1&&index!==next;
    index=next;moving=true;
    screen.style.overflow='hidden';
    measure();
    const duration=instant||motion.matches?0:between?720:520;
    function animate(now:number){
      const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1;
      const ease=t*t*(3-2*t);
      const target=index<0?wide.center:layout.places[index];
      x=startX+(target-startX)*ease;
      scale=initial+((index<0?wide.scale:1)-initial)*ease-(between ? .08*Math.sin(Math.PI*ease) : 0);
      screen.scrollTop=startY+(bottom-startY)*ease;
      paint();
      if(t<1)frame=requestAnimationFrame(animate);
      else finish();
    }
    animate(start);
  }
  function explore(now:number){
    if(!edge||moving||index>=0||drag||document.querySelector('dialog[open]')){edge=0;return}
    const dt=Math.max(0,Math.min(now-last,38));last=now;
    pan(x+edge*dt*.61/scale);
    frame=requestAnimationFrame(explore);
  }
  function pointer(e:PointerEvent){
    if(moving)return;
    if(drag && drag.id===e.pointerId){
      const dx=e.clientX-drag.start,dy=e.clientY-drag.top;
      if(!drag.active){
        if(Math.abs(dy)>12 && Math.abs(dx)<Math.abs(dy)){drag=undefined;return}
        if(Math.abs(dx)<10||Math.abs(dx)<Math.abs(dy)*1.3)return;
        drag.active=true;room.setPointerCapture(e.pointerId);
        room.classList.add('dragging');
      }
      if(index<0)pan(drag.origin-dx/scale);
      else{x=drag.origin-dx*.8;paint()}
    }else if(index<0 && e.pointerType==='mouse' && !motion.matches){
      const width=screen.clientWidth;
      const zone=Math.min(105,width*.13);
      const speed=(Math.max(0,zone-Math.min(width-e.clientX,e.clientX))/zone)**2;
      if(!edge&&speed){cancelAnimationFrame(frame);last=performance.now();frame=requestAnimationFrame(explore)}
      edge=e.clientX<width/2?-speed:speed;
    }
  }
  function release(e:PointerEvent){
    if(!drag||drag.id!==e.pointerId)return;
    const {active,start}=drag;drag=undefined;
    if(!active)return;
    suppress=true;room.classList.remove('dragging');
    const dx=e.clientX-start;
    if(index<0){learned();return}
    if(e.type==='pointerup'&&Math.abs(dx)>Math.min(90,screen.clientWidth*.15)){
      navigate(destination(index,dx>0?'a':'d')!);
    }else travel(index);
  }
  room.addEventListener('pointerdown',e=>{
    suppress=false;edge=0;
    if(moving||!e.isPrimary||e.button!==0||!(e.target instanceof Element)||
      e.target.closest('button:not([data-view]),input,select,textarea,a,label,form,summary,[contenteditable],p,h1,h2,.counts,.text'))return;
    drag={id:e.pointerId,start:e.clientX,top:e.clientY,origin:x,active:false};
  },options);
  room.addEventListener('pointermove',pointer,options);
  room.addEventListener('pointerleave',()=>edge=0,options);
  window.addEventListener('pointerup',release,options);
  window.addEventListener('pointercancel',release,options);
  room.addEventListener('click',e=>{
    if(suppress&&e.detail){e.preventDefault();e.stopPropagation();suppress=false}
  },{...options,capture:true});
  room.addEventListener('focusin',e=>{
    if(index<0&&e.target instanceof HTMLElement&&e.target.dataset.view&&e.target.matches(':focus-visible'))pan(layout.places[Number(e.target.dataset.view)]);
  },options);
  window.addEventListener('keydown',e=>{
    if(index>=0||moving||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented||document.querySelector('dialog[open]')||
      e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable]'))return;
    const key=e.key.toLowerCase();
    if(['arrowright','arrowleft','a','d'].includes(key)){
      e.preventDefault();pan(x+(key==='a'||key==='arrowleft'?-1:1)*.3*screen.clientWidth/scale);learned();
    }
  },options);
  screen.addEventListener('scroll',clamp,options);
  const observer=new ResizeObserver(measure);
  for(const node of [screen,world,...objects])observer.observe(node);
  return {
    update(next:number,sizes:number[]){
      const first=!spans.length;
      spans=sizes;
      if(first||index!==next)travel(next,first);
      else measure();
    },
    destroy(){
      events.abort();cancelAnimationFrame(frame);observer.disconnect();
      screen.style.removeProperty('overflow');
    }
  };
}
