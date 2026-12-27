import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { endTeacherSession } from '$lib/server/auth';

export const GET: RequestHandler = async ({ cookies }) => {
  await endTeacherSession(cookies);
  redirect(303, '/login');
};
