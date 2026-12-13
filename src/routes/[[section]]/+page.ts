import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
  const section = params.section ?? 'home';
  if (!['home', 'collection', 'wishlist','overview'].includes(section)) error(404, 'Section not found');
  return { section, username:'' };
};
