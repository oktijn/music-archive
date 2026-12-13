import { hashName } from '../music/color.ts';

const assets = import.meta.glob<string>('/assets/mininterface/*.png',{eager:true,query:'?url',import:'default'});
const shelves = Object.keys(assets).filter(path => /\/shelf\d+\.png$/.test(path))
  .sort((a,b)=>a.localeCompare(b,'en',{numeric:true}));

// The first shelf has colourful spines. The other exports vary the featured cover.
export function miniatures(wish:string) {
  const alternate = shelves.length > 1 ? 1 + hashName(wish) % (shelves.length - 1) : 0;
  return [assets['/assets/mininterface/home.png'],assets[shelves[0]],assets[shelves[alternate]]];
}
