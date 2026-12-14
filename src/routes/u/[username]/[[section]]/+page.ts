import {normalizeName,usernamePattern} from '#lib/room/credentials.ts';
import {error} from '@sveltejs/kit';
import type {PageLoad} from './$types';

export const load:PageLoad=({params})=>{
  const section=params.section??'home', username=normalizeName(params.username);
  if(!['home','collection','wishlist','overview'].includes(section)||!usernamePattern.test(username)) error(404,'Room unavailable.');
  return {section,username};
};
