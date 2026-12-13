// Dialogul și notificarea de pe iPhone, redesenate pentru varianta din browser. Pe telefon le afișează iOS.
const css = `
.ios-dim{position:fixed;inset:0;z-index:90;display:grid;place-items:center;background:rgba(0,0,0,.5);animation:ios-fade .18s ease-out}
.ios-alert{width:272px;border-radius:16px;overflow:hidden;background:#252527;color:#fff;text-align:center;animation:ios-pop .24s cubic-bezier(.2,.9,.3,1.15)}
.ios-alert h2{margin:20px 18px 4px;font-size:17px;line-height:22px;font-weight:700}
.ios-alert p{margin:0 18px 20px;font-size:14px;line-height:19px;color:#d6d6d9}
.ios-alert div{display:flex;border-top:1px solid #3d3d40}
.ios-alert button{flex:1;min-height:46px;border:0;background:none;color:#ff94ca;font:500 16px inherit;font-family:inherit;cursor:pointer}
.ios-alert button+button{border-left:1px solid #3d3d40}
.ios-alert button.bad{color:#ff7d95;font-weight:700}
.ios-alert button:active{background:#38383b}
.ios-note{position:fixed;z-index:80;top:8px;left:8px;right:8px;display:flex;gap:11px;align-items:center;padding:12px 14px;border:0;border-radius:22px;background:#2b2b2eF5;color:#fff;text-align:left;font-family:inherit;box-shadow:0 12px 34px rgba(0,0,0,.55);cursor:pointer;animation:ios-drop .42s cubic-bezier(.2,.9,.25,1.08)}
.ios-note.out{animation:ios-lift .26s ease-in forwards}
.ios-note i{flex:none;width:38px;height:38px;border-radius:9px;background:#000;display:grid;place-items:center}
.ios-note b{display:block;font-size:15px;line-height:19px}
.ios-note small{display:block;margin-top:1px;font-size:14px;line-height:18px;color:#dcdce0}
@keyframes ios-fade{from{opacity:0}}@keyframes ios-pop{from{opacity:0;transform:scale(1.12)}}
@keyframes ios-drop{from{transform:translateY(-130%)}}@keyframes ios-lift{to{transform:translateY(-130%)}}
@media (prefers-reduced-motion:reduce){.ios-dim,.ios-alert,.ios-note{animation:none}}`;
document.head.append(Object.assign(document.createElement('style'), { textContent: css }));
const el = (tag, text, cls) => Object.assign(document.createElement(tag), { textContent: text ?? '', className: cls ?? '' });

export function alertDialog(title, body, buttons) {
  const list = buttons?.length ? buttons : [{ text: 'OK' }];
  const dim = el('div', '', 'ios-dim'), box = el('div', '', 'ios-alert'), row = el('div');
  box.setAttribute('role', 'alertdialog'); box.setAttribute('aria-label', title);
  const close = (b) => { dim.remove(); removeEventListener('keydown', key); b?.onPress?.(); };
  const key = (e) => { if (e.key === 'Escape') close(list.find((b) => b.style === 'cancel')); };
  for (const b of list) { const n = el('button', b.text, b.style === 'destructive' ? 'bad' : ''); n.onclick = () => close(b); row.append(n); }
  box.append(el('h2', title)); if (body) box.append(el('p', body));
  box.append(row); dim.append(box); document.body.append(dim); addEventListener('keydown', key); row.lastChild.focus({ preventScroll: true });
}

let queue = Promise.resolve();
export function banner(title, body, onPress) {
  queue = queue.then(() => new Promise((done) => {
    const n = el('button', '', 'ios-note'), icon = el('i'), text = el('span');
    n.setAttribute('aria-label', `${title}. ${body}`);
    icon.innerHTML = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ff94ca" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3v7a2 2 0 0 0 4 0V3M9 12v9M17 3c-2 1-3 4-3 7 0 2 1 3 3 3v8"/></svg>';
    text.append(el('b', title), el('small', body)); n.append(icon, text); document.body.append(n);
    let gone = false;
    const out = () => { if (gone) return; gone = true; n.classList.add('out'); setTimeout(() => { n.remove(); done(); }, 280); };
    n.onclick = () => { out(); onPress(); };
    setTimeout(out, 5200);
  }));
}
