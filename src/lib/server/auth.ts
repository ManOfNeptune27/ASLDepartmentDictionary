import type { Cookies } from '@sveltejs/kit';
import { dev } from '$app/environment';
import { db } from '$lib/db';
import { env } from '$env/dynamic/private';
import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';

const scryptOptions = { N: 16_384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 };

function deriveKey(password: string, salt: Buffer, keyLength: number) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, keyLength, scryptOptions, (error, derivedKey) => {
      if (error) {
        reject(error);
      } else {
        resolve(derivedKey as Buffer);
      }
    });
  });
}

export type Teacher = { id: number; username: string; isAdmin: boolean };

export const SESSION_COOKIE_NAME = 'teacher_session';
const LEGACY_USER_COOKIE = 'teacher_user';
const SESSION_SECONDS = 60 * 60 * 8;
const SESSION_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

// Only the hash is stored, so a copy of the database cannot be used to sign in.
function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export async function verifyTeacherCredentials(username: string, password: string) {
  const result = await db.execute({
    sql: `SELECT id, password FROM teachers WHERE username = ?`,
    args: [username]
  });
  const row = result.rows[0];
  if (!row) return null;

  const storedPassword = String(row.password);
  let valid = false;

  if (storedPassword.startsWith('scrypt$')) {
    const [, saltBase64, hashBase64] = storedPassword.split('$');
    if (saltBase64 && hashBase64) {
      const salt = Buffer.from(saltBase64, 'base64');
      const expectedHash = Buffer.from(hashBase64, 'base64');
      const actualHash = await deriveKey(password, salt, expectedHash.length);
      valid = expectedHash.length === actualHash.length && timingSafeEqual(expectedHash, actualHash);
    }
  } else if (storedPassword === password) {
    valid = true;
    await db.execute({
      sql: `UPDATE teachers SET password = ? WHERE id = ?`,
      args: [await hashPassword(password), row.id]
    });
  }

  return valid ? Number(row.id) : null;
}

export async function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = await deriveKey(password, salt, 64);
  return `scrypt$${salt.toString('base64')}$${hash.toString('base64')}`;
}

export async function getSessionTeacher(token: string | undefined): Promise<Teacher | null> {
  if (!token || !SESSION_TOKEN_PATTERN.test(token)) return null;

  const result = await db.execute({
    sql: `SELECT t.id, t.username
          FROM teacher_sessions s
          JOIN teachers t ON t.id = s.teacher_id
          WHERE s.token_hash = ? AND s.expires_at > ?`,
    args: [hashToken(token), new Date().toISOString()]
  });
  const row = result.rows[0];
  if (!row) return null;

  const username = String(row.username);
  return { id: Number(row.id), username, isAdmin: Boolean(env.ADMIN_USER) && username === env.ADMIN_USER };
}

export async function startTeacherSession(cookies: Cookies, teacherId: number) {
  const token = randomBytes(32).toString('base64url');
  const now = Date.now();

  await db.batch(
    [
      {
        sql: `DELETE FROM teacher_sessions WHERE expires_at <= ?`,
        args: [new Date(now).toISOString()]
      },
      {
        sql: `INSERT INTO teacher_sessions (token_hash, teacher_id, expires_at) VALUES (?, ?, ?)`,
        args: [hashToken(token), teacherId, new Date(now + SESSION_SECONDS * 1000).toISOString()]
      }
    ],
    'write'
  );

  cookies.set(SESSION_COOKIE_NAME, token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: !dev,
    maxAge: SESSION_SECONDS
  });
  cookies.delete(LEGACY_USER_COOKIE, { path: '/' });
}

export async function endTeacherSession(cookies: Cookies) {
  const token = cookies.get(SESSION_COOKIE_NAME);
  cookies.delete(SESSION_COOKIE_NAME, { path: '/' });
  cookies.delete(LEGACY_USER_COOKIE, { path: '/' });

  if (token && SESSION_TOKEN_PATTERN.test(token)) {
    await db.execute({
      sql: `DELETE FROM teacher_sessions WHERE token_hash = ?`,
      args: [hashToken(token)]
    });
  }
}

export async function deleteTeacher(teacherId: number) {
  await db.batch(
    [
      { sql: `DELETE FROM teacher_sessions WHERE teacher_id = ?`, args: [teacherId] },
      { sql: `DELETE FROM teachers WHERE id = ?`, args: [teacherId] }
    ],
    'write'
  );
}
