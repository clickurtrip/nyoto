import Database from 'better-sqlite3';
import { drizzle, type BetterSQLite3Database } from 'drizzle-orm/better-sqlite3';
import fs from 'node:fs';
import path from 'node:path';
import * as schema from './schema';
import { MIGRATIONS } from './migrate';
import { CompatDatabase } from './sqlite-compat';

export const DATA_DIR = path.resolve(process.env.DATA_DIR || './data');

type Db = BetterSQLite3Database<typeof schema>;
const g = globalThis as unknown as { __nimDb?: { db: Db; raw: Database.Database } };

/**
 * Uses the native better-sqlite3 add-on when it loads. Some hosts (old glibc) cannot load it, so then
 * fall back to Node's built-in SQLite. Set SQLITE_DRIVER=builtin to force the built-in one.
 */
function openDatabase(file: string): Database.Database {
  if (process.env.SQLITE_DRIVER !== 'builtin') {
    try {
      return new Database(file);
    } catch (e) {
      console.warn('better-sqlite3 could not load, using built-in SQLite instead:', (e as Error).message.split('\n')[0]);
    }
  }
  return new CompatDatabase(file) as unknown as Database.Database;
}

function open() {
  fs.mkdirSync(path.join(DATA_DIR, 'files'), { recursive: true });
  // Older installs used nimantran.db; keep using it if it is already there.
  const legacy = path.join(DATA_DIR, 'nimantran.db');
  const dbFile = fs.existsSync(legacy) && !fs.existsSync(path.join(DATA_DIR, 'nyoto.db')) ? legacy : path.join(DATA_DIR, 'nyoto.db');
  const raw = openDatabase(dbFile);
  // Set the wait time first, so a second process opening the database at the same moment
  // (for example parallel build workers) waits instead of failing with "database is locked".
  raw.pragma('busy_timeout = 5000');
  raw.pragma('journal_mode = WAL');
  raw.pragma('synchronous = NORMAL');
  raw.pragma('foreign_keys = OFF');
  raw.exec('CREATE TABLE IF NOT EXISTS _migrations (id INTEGER PRIMARY KEY, applied_at INTEGER NOT NULL)');
  const done = new Set(raw.prepare('SELECT id FROM _migrations').all().map((r) => (r as { id: number }).id));
  MIGRATIONS.forEach((sql, i) => {
    const id = i + 1;
    if (done.has(id)) return;
    raw.transaction(() => {
      raw.exec(sql);
      raw.prepare('INSERT INTO _migrations (id, applied_at) VALUES (?, ?)').run(id, Date.now());
    })();
  });
  // A restart interrupts any image-generation job that was running.
  raw.exec("UPDATE events SET gen_status = 'idle' WHERE gen_status = 'running'");
  return { raw, db: drizzle(raw, { schema }) as Db };
}

if (!g.__nimDb) g.__nimDb = open();
export const db = g.__nimDb.db;
export const rawDb = g.__nimDb.raw;

/** Absolute path for a file stored under DATA_DIR/files. Rejects path traversal. */
export function filePath(rel: string): string {
  const base = path.join(DATA_DIR, 'files');
  const full = path.resolve(base, rel);
  if (!full.startsWith(base + path.sep)) throw new Error('Invalid file path');
  return full;
}
