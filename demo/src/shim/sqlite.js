// node:sqlite peste sql.js: aceeași bază SQLite ca pe server, dar în memoria paginii.
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
let SQL, saved = null;
export const ready = async (bytes) => { SQL ??= await initSqlJs({ locateFile: () => '/sql.wasm' }); saved = bytes; };
export class DatabaseSync {
  constructor() { this.db = saved ? new SQL.Database(saved) : new SQL.Database(); this.gen = 0; }
  exec(sql) { this.db.exec(sql); }
  prepare(sql) {
    let st = null, gen = -1;
    const use = (p) => { if (gen !== this.gen) { st = this.db.prepare(sql); gen = this.gen; } st.bind(p.map((v) => v === undefined ? null : v)); return st; };
    return {
      all: (...p) => { const s = use(p), out = []; while (s.step()) out.push(s.getAsObject()); s.reset(); return out; },
      get: (...p) => { const s = use(p), row = s.step() ? s.getAsObject() : undefined; s.reset(); return row; },
      run: (...p) => { const s = use(p); s.step(); s.reset(); return { changes: this.db.getRowsModified() }; },
    };
  }
  export() { const b = this.db.export(); this.gen++; this.db.exec('PRAGMA foreign_keys = ON'); return b; }
  close() { this.db.close(); }
}
