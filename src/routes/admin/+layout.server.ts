import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, url }) => {
  if (!locals.teacher) {
    const next = `${url.pathname}${url.search}`;
    redirect(303, `/login?next=${encodeURIComponent(next)}`);
  }

  return {};
};
