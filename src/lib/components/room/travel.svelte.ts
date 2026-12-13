import {goto} from '$app/navigation';
import {stops} from '../../room/navigation.ts';

const tutorial='music-archive:navigation:2';
export class Travel {
  guide=$state(false);
  private pending=false;
  private done=false;
  teach(){
    try{if(localStorage.getItem(tutorial))return}catch{/* Optional storage */}
    const timer=setTimeout(()=>{if(!this.done)this.guide=true},1500);
    return ()=>clearTimeout(timer);
  }
  learned(){
    this.done=true;this.guide=false;
    try{localStorage.setItem(tutorial,'done')}catch{/* Optional storage */}
  }
  async move(next:number,username:string){
    if(this.pending)return;
    const prefix=username?'/u/'+username:'';
    const target=next===-1?'/overview':next?'/'+stops[next].toLowerCase():'';
    this.pending=true;
    try{await goto((prefix+target)||'/',{reset:false});this.learned()}
    finally{this.pending=false}
  }
}
