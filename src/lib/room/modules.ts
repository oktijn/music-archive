export const modules={
  vector:{title:'Vector display',size:'Wide',symbol:'◌ ∿ ◌'},
  listening:{title:'Listening log',size:'Tall',symbol:'▅▃▇▆▂'},
  game:{title:'Guess the album',size:'Tall',symbol:'A / ?'},
  notes:{title:'Catalogue notes',size:'Compact',symbol:'≡ +'},
  profile:{title:'Profile',size:'Fixed base',symbol:'◉ 88'}
} as const;
export type Module=keyof typeof modules;
export const standard=Object.keys(modules) as Module[];
export function validOrder(list:string[]):list is Module[] {
  return list.at(-1)==='profile' && list.every(m=>Object.hasOwn(modules,m)) && new Set(list).size===list.length;
}
export function finish(index:number){return index%3===2?'silver':'dark'}
export const mounted=(index:number)=>index===0 || index===3;

export const baseboards={
  'white-low':['White · low',28,'#e2e0d9'],'white-medium':['White · medium',51,'#e2e0d9'],
  'black-low':['Black · low',28,'#383632'],'black-medium':['Black · medium',51,'#383632'],
  'oak-low':['Natural · low',32,'var(--timber)'],'oak-high':['Natural · high',65,'var(--timber)'],
  moulding:['Decorative',72,'#e6decb'],none:['No baseboard',0,'transparent']
} as const;
export type Trim=keyof typeof baseboards;
export function defaultTrim(wall:string):Trim {
  return wall==='white'?'white-medium':wall==='black'?'black-medium':'oak-low';
}
