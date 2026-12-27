import { createHash } from 'node:crypto';
import { db } from '$lib/db';

export const LOGIN_WINDOW_MINUTES = 15;
const WINDOW_MS = LOGIN_WINDOW_MINUTES * 60 * 1000;
const MAX_PER_ACCOUNT = 5;
// Higher because a whole classroom can share one address.
const MAX_PER_ADDRESS = 30;

function hashKey(...parts: string[]) {
  return createHash('sha256').update(JSON.stringify(parts)).digest('hex');
}

function attemptKeys(address: string, username: string) {
  return {
    account: hashKey('account', address, username.toLowerCase()),
    address: hashKey('address', address)
  };
}

/**
 * Records a sign-in attempt and reports whether it may go ahead. Attempts are kept in the
 * database because each server instance has its own memory. The attempt is saved before it is
 * counted so that simultaneous requests cannot slip past the limit.
 */
export async function recordLoginAttempt(address: string, username: string) {
  const keys = attemptKeys(address, username);
  const now = Date.now();
  const since = new Date(now - WINDOW_MS).toISOString();
  const count = `SELECT COUNT(*) AS total FROM login_attempts WHERE attempt_key = ?`;
  const insert = `INSERT INTO login_attempts (attempt_key, attempted_at) VALUES (?, ?)`;
  const attemptedAt = new Date(now).toISOString();

  const results = await db.batch(
    [
      { sql: `DELETE FROM login_attempts WHERE attempted_at <= ?`, args: [since] },
      { sql: insert, args: [keys.account, attemptedAt] },
      { sql: insert, args: [keys.address, attemptedAt] },
      { sql: count, args: [keys.account] },
      { sql: count, args: [keys.address] }
    ],
    'write'
  );

  return (
    Number(results[3].rows[0]?.total ?? 0) <= MAX_PER_ACCOUNT &&
    Number(results[4].rows[0]?.total ?? 0) <= MAX_PER_ADDRESS
  );
}

/** A successful sign-in resets the account count and does not count against the address. */
export async function clearLoginAttempts(address: string, username: string) {
  const keys = attemptKeys(address, username);
  await db.batch(
    [
      { sql: `DELETE FROM login_attempts WHERE attempt_key = ?`, args: [keys.account] },
      {
        sql: `DELETE FROM login_attempts
              WHERE id = (SELECT MAX(id) FROM login_attempts WHERE attempt_key = ?)`,
        args: [keys.address]
      }
    ],
    'write'
  );
}
