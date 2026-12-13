export const stops = ['Home','Collection','Wishlist'];

export function destination(index:number,key:string) {
  switch(key.toLowerCase()) {
    case 'arrowleft': case 'a': return (index+stops.length-1)%stops.length;
    case 'arrowright': case 'd': return (index+1)%stops.length;
    case '1': case '2': case '3': return Number(key)-1;
    default: return null;
  }
}
