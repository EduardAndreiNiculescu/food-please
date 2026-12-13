// Aplicația și panoul rulează în cadrul demo-ului. /api răspunde din motorul local, nu din rețea.
if (window.parent === window || !window.parent.__ready) location.replace(location.pathname.startsWith('/panel') ? '/demo?view=vendor' : '/demo?view=participant');
const real = window.fetch.bind(window);
window.fetch = async (input, init = {}) => {
  const url = new URL(typeof input === 'string' ? input : input.url, location.href);
  if (url.origin !== location.origin || !url.pathname.startsWith('/api/')) return real(input, init);
  const engine = await window.parent.__ready;
  const r = await engine.request(init.method ?? 'GET', url.pathname.slice(4) + url.search, init.body ? JSON.parse(init.body) : undefined);
  return new Response(JSON.stringify(r.body), { status: r.status, headers: { 'content-type': 'application/json', 'x-now': String(engine.now()) } });
};
