// Router minim cu interfața Express folosită de http/routes.ts.
export default { Router() {
  const routes = [], mw = [];
  const add = (m) => (path, fn) => routes.push({ m, parts: path.split('/').filter(Boolean), fn });
  const r = { get: add('GET'), post: add('POST'), use: (f) => mw.push(f) };
  r.handle = (method, url, body) => new Promise((resolve, reject) => {
    const u = new URL(url, 'http://demo'), parts = u.pathname.split('/').filter(Boolean).map(decodeURIComponent);
    const res = { headersSent: false, code: 200, setHeader() {}, status(c) { this.code = c; return this; }, type() { return this; },
      json(v) { this.headersSent = true; resolve({ status: this.code, body: v === undefined ? null : v }); }, send(v) { this.json(v); } };
    for (const x of routes) {
      if (x.m !== method || x.parts.length !== parts.length) continue;
      const params = {};
      if (!x.parts.every((p, i) => p[0] === ':' ? (params[p.slice(1)] = parts[i], true) : p === parts[i])) continue;
      return x.fn({ params, query: Object.fromEntries(u.searchParams), body }, res, reject);
    }
    reject(Object.assign(new Error('Ruta nu există.'), { status: 404, code: 'not_found' }));
  });
  return r;
} };
