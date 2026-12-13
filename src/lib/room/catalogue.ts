export type Level = 'upper' | 'lower';
export type Category = 'couch' | 'sofa' | 'plant' | 'stereo' | 'window' | 'album' | 'painting';

export interface Decoration {
  id: string;
  name: string;
  category: Category;
  level: Level;
  ratio: number;
  scale: number;
  asset?: string;
  unique?: boolean;
  interaction?: 'open';
}

// Scale is the full export height in room units, including transparent padding.
function furniture(category: 'couch' | 'sofa' | 'plant', scale: number, items: [string, string, number][]): Decoration[] {
  return items.map(([id, name, width]) => ({
    id, name, category, level:'lower', ratio:width / 1080, scale, asset:id
  }));
}

export const decorations: Decoration[] = [
  ...furniture('couch', .74, [
    ['couch1','Cognac leather',2978], ['couch2','Black leather',2331], ['couch3','Grey linen',2400],
    ['couch4','Sand cushions',2372], ['couch5','Curved ivory',2850], ['couch6','Ruby velvet',2640],
    ['couch7','Cream loveseat',1851]
  ]),
  ...furniture('sofa', 1, [
    ['sofa1','Leather wingback',776], ['sofa2','Charcoal wingback',806], ['sofa3','Blue armchair',832]
  ]),
  ...furniture('plant', 1.48, [
    ['plant1','Tall broadleaf',910], ['plant2','Small fern',308], ['plant3','Palm',1080], ['plant4','Glossy leaf',438]
  ]),
  {id:'stereo', name:'Turntable console', category:'stereo', level:'lower', ratio:.92, scale:1.04},
  {id:'window', name:'Casement window', category:'window', level:'upper', ratio:1280/1120, scale:1.12,
    interaction:'open', unique:true},
  {id:'album', name:'Framed album', category:'album', level:'upper', ratio:1, scale:.69}
];

export const views = [
  ['view1','Misty valley'], ['view2','Pine cabins'], ['view3','Autumn cemetery'], ['view4','Woodland chapel'],
  ['view5','Waterfront'], ['view6','Rolling hills'], ['view7','Northern lights']
] as const;
export const walls = { white:'White', black:'Black', brick:'Exposed brick' };
export const floors = { concrete:'Concrete', hardwood:'Dark hardwood', carpet:'Burgundy carpet' };
export const locations = ['Left of Home', 'Home to Collection', 'Collection to Wishlist', 'Right of Wishlist'];
export const decoration = (id?: string) => decorations.find(item => item.id === id);
export const interiorImage = (asset:string, small = false) => '/interior/' + asset + (small ? '-small' : '') + '.webp';
