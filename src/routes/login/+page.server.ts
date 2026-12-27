import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { initDb } from '$lib/db';
import { startTeacherSession, verifyTeacherCredentials } from '$lib/server/auth';
import { clearLoginAttempts, LOGIN_WINDOW_MINUTES, recordLoginAttempt } from '$lib/server/rateLimit';

function toText(value: FormDataEntryValue | null) {
  return typeof value === 'string' ? value.trim() : '';
}

// Only admin pages on this site are valid places to land after signing in.
function adminPath(value: string, origin: string) {
  try {
    const target = new URL(value, origin);
    if (target.origin === origin && /^\/admin(\/|$)/.test(target.pathname)) {
      return `${target.pathname}${target.search}`;
    }
  } catch {
    // Not a usable address.
  }
  return '/admin';
}

export const load: PageServerLoad = ({ locals, url }) => {
  const next = adminPath(url.searchParams.get('next') ?? '', url.origin);

  if (locals.teacher) {
    redirect(303, next);
  }

  return { next };
};

export const actions: Actions = {
  default: async ({ request, cookies, url, getClientAddress }) => {
    const formData = await request.formData();
    const username = toText(formData.get('username'));
    const password = toText(formData.get('password'));
    const next = adminPath(toText(formData.get('next')), url.origin);

    if (!username || !password) {
      return fail(400, {
        error: 'Username and password are required.',
        values: { username, next }
      });
    }

    await initDb();
    const address = getClientAddress();
    if (!await recordLoginAttempt(address, username)) {
      return fail(429, {
        error: `Too many failed sign-ins. Wait ${LOGIN_WINDOW_MINUTES} minutes and try again.`,
        values: { username, next }
      });
    }

    const teacherId = await verifyTeacherCredentials(username, password);
    if (teacherId === null) {
      return fail(401, {
        error: 'Invalid login. Please check your teacher credentials.',
        values: { username, next }
      });
    }

    await clearLoginAttempts(address, username);
    await startTeacherSession(cookies, teacherId);
    redirect(303, next);
  }
};
