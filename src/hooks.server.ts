import { redirect, type Handle } from '@sveltejs/kit';
import { getSessionTeacher, SESSION_COOKIE_NAME } from '$lib/server/auth';

// Only these routes depend on who is signed in, so public pages skip the lookup.
const TEACHER_ROUTES = /^\/(admin|api|login)(\/|$)/;
const ADMIN_ROUTES = /^\/admin(\/|$)/;

export const handle: Handle = async ({ event, resolve }) => {
  const { pathname, search } = event.url;

  event.locals.teacher = TEACHER_ROUTES.test(pathname)
    ? await getSessionTeacher(event.cookies.get(SESSION_COOKIE_NAME))
    : null;

  // Checked here because a data request can skip a layout's load function.
  // Form actions return their own 401 so the page can show the message.
  const isFormAction = event.request.method === 'POST' && !event.isDataRequest;
  if (ADMIN_ROUTES.test(pathname) && !event.locals.teacher && !isFormAction) {
    redirect(303, `/login?next=${encodeURIComponent(`${pathname}${search}`)}`);
  }

  return resolve(event);
};
