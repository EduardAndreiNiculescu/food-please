import './engine.js';
const $ = (s) => document.querySelector(s), q = new URLSearchParams(location.search), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const VENDOR = 'smash-lab', frames = { participant: $('#participant'), vendor: $('#vendor') };
let view = '', engine, marked = null, busy = false, moving = false;
let st = { on: q.has('tour'), step: 0, phase: 0, order: null };
try { const s = JSON.parse(sessionStorage.getItem('fp.tour')); if (s && q.has('tour')) st = s; } catch {}
const save = () => sessionStorage.setItem('fp.tour', JSON.stringify(st));
const app = () => frames.participant.contentWindow?.__app;
const doc = (v) => frames[v].contentDocument;
function show(v) {
  view = v;
  $('#phone').classList.toggle('off', v !== 'participant'); frames.vendor.classList.toggle('off', v !== 'vendor');
  document.querySelectorAll('.sw button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === v));
}
const seen = (e) => { if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: false }) && !e.closest('[aria-hidden="true"]'); };
const label = (v, re, i = -1) => [...(doc(v)?.querySelectorAll('[aria-label]') ?? [])].filter((e) => re.test(e.getAttribute('aria-label')) && seen(e)).at(i);
const order = () => Object.values(app()?.useFood.getState().orders ?? {}).find((o) => o.id === st.order);
const card = () => { const o = order(); return o && doc('vendor')?.querySelector(`article[aria-label="Comanda ${o.code}"]`); };
const LANE = { placed: 0, accepted: 1, preparing: 2, ready: 3, in_locker: 4 };
const cardBtn = () => { const c = card(); if (c) return c.querySelector('.order-main'); return doc('vendor')?.querySelectorAll('.lane-tab')[LANE[order()?.status]]; };
const nav = (name, p) => app()?.nav.navigate(name, p);
const food = () => { app()?.nav.popToTop?.(); if (app()?.nav.canGoBack()) app().nav.reset({ index: 0, routes: [{ name: 'Main' }] }); app()?.useFood.setState({ tab: 'food' }); };
const route = () => app()?.nav.getCurrentRoute()?.name;
const full = () => engine.vendor(VENDOR);
const S = [
  { t: 'Discover', x: 'Descoperă restaurantele festivalului și comandă înainte să ajungi la food court.', v: 'participant',
    s: () => 'Deschide Patty Club.', target: () => label('participant', /Patty Club/), done: () => route() === 'Vendor', enter: food },
  { t: 'Order', x: 'Comanda este trimisă către restaurant înainte ca participantul să ajungă fizic la stand.', v: 'participant',
    s: () => ({ Vendor: 'Adaugă un produs, apoi deschide coșul.', Cart: 'Verifică estimarea și continuă.', Checkout: 'Plată demonstrativă: nu se cer și nu se procesează date bancare.' }[route()] ?? ''),
    target: () => { const n = app()?.useFood.getState().cart.lines.length;
      return route() === 'Vendor' ? (n ? label('participant', /^Vezi coșul|^View cart/) : label('participant', /^(Adaugă|Add) /, 0) ) : route() === 'Cart' ? label('participant', /plată|payment/i) : label('participant', /^(Plătește|Pay) /); },
    enter: () => { if (!['Vendor', 'Cart', 'Checkout', 'Order'].includes(route())) nav('Vendor', { id: VENDOR }); },
    done: () => { const o = Object.values(app()?.useFood.getState().orders ?? {}).find((x) => x.vendorId === VENDOR && !['picked_up', 'cancelled', 'rejected'].includes(x.status)); if (o) { st.order = o.id; save(); } return !!o; }, after: 1800 },
  { t: 'Vendor dashboard', x: 'Vezi cum aceeași comandă este gestionată de restaurant.', v: 'vendor',
    s: () => order() ? `Comanda ta: ${order().code}. ${{ placed: 'Accept-o.', accepted: 'Începe prepararea.', preparing: 'Este în preparare.' }[order().status] ?? ''}` : '',
    target: cardBtn, done: () => ['preparing', 'ready', 'in_locker', 'picked_up'].includes(order()?.status), after: 1200 },
  { t: 'Digital capacity control', x: 'Food Please nu mută coada în telefon. Vendorii își controlează capacitatea comenzilor digitale.', v: 'vendor',
    s: () => { const v = full(); return st.phase === 0 ? `${v.queue} din ${v.maxActive} comenzi active. Simulează o aglomerare (scenariu demo).` : st.phase === 1 ? `Aproape de limită: ${v.queue} din ${v.maxActive}.` : st.phase === 2 ? `Limită atinsă: ${v.queue} din ${v.maxActive}. Comenzile digitale noi sunt oprite.` : 'Participantul vede limita și standurile care pot primi comenzi.'; },
    btn: () => ['Adaugă comenzi demo', 'Umple ultimul loc', 'Vezi ce vede participantul', 'Next'][st.phase],
    target: () => st.phase < 3 ? doc('vendor')?.querySelector('.limit') : label('participant', /^(La .+ e gata în|.+ is ready in)/),
    next: async () => {
      const v = full(), left = v.maxActive - v.queue;
      if (st.phase === 0) { engine.fill(VENDOR, Math.max(0, left - 1)); st.phase = 1; }
      else if (st.phase === 1) { engine.fill(VENDOR, left); st.phase = 2; }
      else if (st.phase === 2) { st.phase = 3; app().useFood.getState().clearCart(); food(); await wait(60); nav('Vendor', { id: VENDOR }); show('participant'); }
      else return true;
    }, scroll: true },
  { t: 'Order ready', x: 'Participantul află când mâncarea este pregătită și nu trebuie să aștepte permanent lângă stand.', v: 'vendor',
    s: () => ({ preparing: `Marchează ${order()?.code} ca gata.`, ready: order()?.loading ? 'Confirmă încărcarea în locker.' : 'Pune comanda în locker.', in_locker: 'Participantul a primit notificarea.' }[order()?.status] ?? ''),
    target: cardBtn, done: () => ['in_locker', 'picked_up'].includes(order()?.status), after: 600 },
  { t: 'Pickup', x: 'Ridicare de la un ghișeu dedicat sau dintr-un smart locker. Ridicarea automatizată folosește un prototip hardware realizat de echipă. Demo-ul public nu îl controlează.', v: 'participant',
    s: () => order()?.status === 'picked_up' ? 'Ușa s-a deschis (simulat). Comanda este ridicată.' : 'Glisează în aplicație ca să deschizi lockerul simulat.',
    enter: () => { food(); setTimeout(() => nav('Order', { id: st.order }), 60); }, target: () => null, scroll: true,
    btn: () => order()?.status === 'picked_up' ? 'Finalizează' : 'Deschide lockerul simulat',
    next: async () => { const o = order(); if (o?.status === 'picked_up' || !o) return true; await frames.participant.contentWindow.fetch(`/api/orders/${o.id}/open`, { method: 'POST', body: JSON.stringify({ deviceId: o.deviceId }) }); } },
];
function mark(e) {
  if (marked === e) return;
  if (marked) { marked.style.outline = ''; marked.style.outlineOffset = ''; }
  marked = e ?? null;
  if (e) { e.style.outline = '4px solid #ff7ee0'; e.style.outlineOffset = '2px'; const r = e.getBoundingClientRect(), h = e.ownerDocument.documentElement.clientHeight; if (r.top < 0 || r.bottom > h) e.scrollIntoView({ block: 'center' }); }
}
const set = (s, t) => { const e = $(s); if (e.textContent !== t) e.textContent = t; };
function draw() {
  if (!st.on) { mark(null); set('#num', ''); $('#bar').hidden = true; set('#ti', view === 'vendor' ? 'Panoul vendorului' : 'Aplicația participantului'); set('#tx', view === 'vendor' ? 'Gestionează comenzile și limita digitală de la Patty Club.' : 'Comandă liber. Plata este simulată.'); set('#sub', ''); set('#next', 'Start guided demo'); $('#skip').hidden = true; return; }
  const s = S[st.step]; $('#bar').hidden = false; $('#skip').hidden = false;
  set('#num', `${st.step + 1} / 7`); $('#bar u').style.width = `${((st.step + 1) / 7) * 100}%`;
  set('#ti', s.t); set('#tx', s.x); set('#sub', s.s()); set('#next', s.btn?.() ?? 'Next'); set('#skip', 'Skip Tour');
  mark(view === (st.step === 3 && st.phase === 3 ? 'participant' : s.v) ? s.target() : null);
}
async function go(i) {
  st.step = i; st.phase = 0; save(); mark(null);
  if (i >= S.length) { st.on = false; sessionStorage.removeItem('fp.tour'); $('#end').hidden = false; draw(); return; }
  show(S[i].v); S[i].enter?.(); draw();
}
async function next() {
  if (busy || moving) return;
  if (!st.on) return restart(true);
  busy = true; const s = S[st.step];
  try {
    if (s.next) { if (await s.next()) await go(st.step + 1); else { save(); draw(); } }
    else { if (view !== s.v) show(s.v); if (s.done()) return; const e = s.target(); if (e) e.click(); else s.enter?.(); }
  } finally { await wait(350); busy = false; }
}

async function tick() {
  if (!engine || !app()) return;
  if (st.on && !moving && S[st.step]?.done?.()) { moving = true; const i = st.step; draw(); await wait(S[i].after ?? 300); if (st.on && st.step === i) await go(i + 1); moving = false; }
  draw();
}
async function restart(tour) {
  $('#end').hidden = true; st = { on: tour, step: 0, phase: 0, order: null }; save();
  await engine.request('POST', '/demo/reset', {});
  app()?.useFood.setState({ cart: { vendorId: null, lines: [] }, orders: {}, notified: {} });
  history.replaceState(null, '', tour ? '/demo?tour=1' : `/demo?view=${view}`);
  food(); frames.vendor.contentWindow.location.replace(`/panel/stand/${VENDOR}`);
  if (tour) await go(0); else draw();
}
$('#next').onclick = next;
$('#skip').onclick = () => { st.on = false; sessionStorage.removeItem('fp.tour'); history.replaceState(null, '', `/demo?view=${view}`); draw(); };
$('#restart').onclick = () => restart(st.on);
document.querySelectorAll('.sw button').forEach((b) => (b.onclick = () => { show(b.dataset.v); draw(); }));
document.querySelectorAll('[data-e]').forEach((b) => (b.onclick = async () => { const e = b.dataset.e; if (e === 'restart') return restart(true); $('#end').hidden = true; show(e); history.replaceState(null, '', `/demo?view=${e}`); draw(); }));
show(st.on ? S[Math.min(st.step, 5)].v : q.get('view') === 'vendor' ? 'vendor' : 'participant');
window.__ready.then(async (e) => {
  engine = e; frames.participant.src = '/app.html'; frames.vendor.src = `/panel/stand/${VENDOR}`;
  for (let i = 0; i < 200 && !(app()?.nav.isReady() && app().useFood.getState().vendors.length); i++) await wait(50);
  $('#boot').remove(); if (st.on) S[st.step]?.enter?.(); draw(); setInterval(tick, 250);
}).catch((err) => { console.error(err); $('#boot').textContent = 'Demo-ul nu a pornit. Reîncarcă pagina.'; });
