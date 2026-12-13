import {error} from '@sveltejs/kit';
import type {PageLoad} from './$types';

export const load:PageLoad=({params})=>{
  const section=params.section??'home', username=params.username.toLowerCase();
  if(!['home','collection','wishlist','overview'].includes(section)||!/^[a-z0-9_]{3,30}$/.test(username)) error(404,'Room unavailable.');
  return {section,username};
};
