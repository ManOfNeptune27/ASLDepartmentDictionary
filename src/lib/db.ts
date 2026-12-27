import { createClient } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { TURSO_URL, TURSO_AUTH_TOKEN } from '$env/static/private';

if (!TURSO_URL) {
  throw new Error(
    'TURSO_URL is not configured. Copy .env.example to .env, add your Turso database URL and auth token, then restart the dev server.',
  );
}

export const db = createClient({
  url: TURSO_URL,
  authToken: TURSO_AUTH_TOKEN,
});

export const drizzleDb = drizzle(db);

export async function initDb() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS signs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      word TEXT NOT NULL,
      gloss TEXT,
      handshape TEXT,
      location TEXT,
      movement TEXT,
      palm_orientation TEXT,
      non_manual_signals TEXT,
      gif_url TEXT NOT NULL,
      gif_size INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sign_books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sign_id INTEGER NOT NULL,
      book TEXT NOT NULL,
      unit TEXT NOT NULL,
      FOREIGN KEY (sign_id) REFERENCES signs(id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sentences (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      text TEXT NOT NULL,
      gif_url TEXT NOT NULL,
      gif_size INTEGER NOT NULL DEFAULT 0,
      submitted_at TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sentence_signs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sentence_id INTEGER NOT NULL,
      sign_id INTEGER NOT NULL,
      position INTEGER NOT NULL,
      FOREIGN KEY (sentence_id) REFERENCES sentences(id),
      FOREIGN KEY (sign_id) REFERENCES signs(id),
      UNIQUE (sentence_id, position)
    )
  `);

  await db.execute(`CREATE INDEX IF NOT EXISTS signs_word_idx ON signs(word)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sign_books_sign_id_idx ON sign_books(sign_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sign_books_book_unit_idx ON sign_books(book, unit)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sentences_text_idx ON sentences(text)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sentence_signs_sentence_id_idx ON sentence_signs(sentence_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sentence_signs_sign_id_idx ON sentence_signs(sign_id)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS teachers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sign_reports (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sign_id INTEGER NOT NULL,
      sign_word TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      created_at TEXT NOT NULL,
      reviewed_at TEXT,
      reviewer_username TEXT
    )
  `);

  await db.execute(`CREATE INDEX IF NOT EXISTS sign_reports_sign_id_idx ON sign_reports(sign_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS sign_reports_status_idx ON sign_reports(status)`);
  await db.execute(
    `CREATE INDEX IF NOT EXISTS sign_reports_created_at_idx ON sign_reports(created_at)`,
  );

  await db.execute(`
    CREATE TABLE IF NOT EXISTS teacher_sessions (
      token_hash TEXT PRIMARY KEY NOT NULL,
      teacher_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS login_attempts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attempt_key TEXT NOT NULL,
      attempted_at TEXT NOT NULL
    )
  `);

  await db.execute(
    `CREATE INDEX IF NOT EXISTS login_attempts_key_idx ON login_attempts(attempt_key)`,
  );
}
