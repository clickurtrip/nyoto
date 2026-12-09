/**
 * Minimal better-sqlite3 look-alike on top of Node's built-in `node:sqlite` (Node 22.5+).
 * Used only when the native better-sqlite3 add-on cannot load (for example on shared hosting with
 * an old glibc). It implements just what Drizzle and src/lib/db.ts use.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */

type Params = unknown[];

class Statement {
  private arrays = false;
  constructor(private st: any) {}
  raw(on = true) {
    this.arrays = on;
    return this;
  }
  private prep() {
    this.st.setReturnArrays(this.arrays);
    return this.st;
  }
  run(...p: Params) {
    const r = this.st.run(...p);
    return { changes: Number(r.changes), lastInsertRowid: r.lastInsertRowid };
  }
  all(...p: Params) {
    return this.prep().all(...p);
  }
  get(...p: Params) {
    return this.prep().get(...p);
  }
}

export class CompatDatabase {
  private db: any;
  private depth = 0;

  constructor(file: string) {
    const mod = (process as any).getBuiltinModule?.('node:sqlite');
    if (!mod?.DatabaseSync) throw new Error('This Node.js version has no built-in SQLite (needs Node 22.5 or newer).');
    this.db = new mod.DatabaseSync(file);
  }

  pragma(text: string) {
    return this.db.prepare(`PRAGMA ${text}`).all();
  }
  exec(sql: string) {
    this.db.exec(sql);
    return this;
  }
  prepare(sql: string) {
    return new Statement(this.db.prepare(sql));
  }
  close() {
    this.db.close();
  }

  transaction<A extends unknown[], R>(fn: (...args: A) => R) {
    const run = (begin: string) => (...args: A): R => {
      const nested = this.depth > 0;
      const name = `sp_${this.depth}`;
      this.db.exec(nested ? `SAVEPOINT ${name}` : begin);
      this.depth++;
      try {
        const out = fn(...args);
        this.depth--;
        this.db.exec(nested ? `RELEASE ${name}` : 'COMMIT');
        return out;
      } catch (e) {
        this.depth--;
        try {
          this.db.exec(nested ? `ROLLBACK TO ${name}; RELEASE ${name}` : 'ROLLBACK');
        } catch {
          /* already rolled back */
        }
        throw e;
      }
    };
    const main: any = run('BEGIN');
    main.deferred = run('BEGIN DEFERRED');
    main.immediate = run('BEGIN IMMEDIATE');
    main.exclusive = run('BEGIN EXCLUSIVE');
    return main as ((...args: A) => R) & {
      deferred: (...args: A) => R;
      immediate: (...args: A) => R;
      exclusive: (...args: A) => R;
    };
  }
}
