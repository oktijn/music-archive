import { error } from '@sveltejs/kit';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params, url }) => {
  const section = params.section ?? 'home';
  if (!['home', 'collection', 'wishlist', 'trash', 'search'].includes(section)) {
    error(404, 'Section not found');
  }
  return { section, term: url.searchParams.get('q') ?? '', decade: Number(url.searchParams.get('decade')) };
};
