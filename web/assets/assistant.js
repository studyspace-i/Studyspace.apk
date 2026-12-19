/* Study Buddy — the assistant chat UI.  Everything from the server is rendered with textContent (never as HTML). */
(() => {
'use strict';
if (window.PSW_AI) return;
const BASE = (typeof API_BASE !== 'undefined' && API_BASE) ? API_BASE : '/api';
const csrf = () => decodeURIComponent((document.cookie.match(/(?:^|; )csrf_token=([^;]+)/) || [])[1] || '');
async function call(path, method = 'GET', body) {
  const h = { 'Content-Type': 'application/json' }; if (method !== 'GET') h['X-CSRF-Token'] = csrf();
  const res = await fetch(BASE + path + (method === 'GET' ? (path.includes('?') ? '&' : '?') + '_=' + Date.now() : ''), { method, headers: h, credentials: 'include', cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await res.json(); } catch (e) {}
  if (!res.ok || j.success === false) { const e = new Error(j.message || 'Something went wrong'); e.status = res.status; throw e; }
  return j.data;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };

const css = `
.psa{position:relative;display:flex;flex-direction:column;height:100%;min-height:0;background:#f4f5fb;font:14px/1.5 "Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a;-webkit-tap-highlight-color:transparent}
.psa *{box-sizing:border-box}
.psa-head{position:relative;flex:none;display:flex;align-items:center;gap:12px;padding:14px 14px 14px 16px;color:#fff;background:linear-gradient(120deg,#4338ca,#6366f1 48%,#06b6d4);overflow:hidden}
.psa-head::before{content:"";position:absolute;right:-40px;top:-60px;width:190px;height:190px;border-radius:50%;background:radial-gradient(circle,rgba(255,255,255,.28),transparent 70%);pointer-events:none}
.psa-av{position:relative;flex:none;width:44px;height:44px;border-radius:15px;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.35);display:grid;place-items:center;box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
.psa-av svg{width:28px;height:28px}
.psa-av::after{content:"";position:absolute;right:-3px;bottom:-3px;width:13px;height:13px;border-radius:50%;background:#22c55e;border:2.5px solid #4f46e5}
.psa-av.think{animation:psaPulse 1.1s ease-in-out infinite}
.psa-ti{flex:1;min-width:0}
.psa-title{font-weight:800;font-size:17px;line-height:1.15;letter-spacing:-.01em}.psa-sub{margin-top:2px;font-size:12px;opacity:.9;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.psa-hbtn{position:relative;display:flex;gap:7px;flex:none}
.psa-hbtn button{background:rgba(255,255,255,.18);border:1px solid rgba(255,255,255,.28);color:#fff;width:38px;height:38px;border-radius:13px;cursor:pointer;display:grid;place-items:center;padding:0;transition:background .2s,transform .15s}
.psa-hbtn button svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.psa-hbtn button:active{transform:scale(.92);background:rgba(255,255,255,.32)}
.psa-body{flex:1;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:14px 12px 10px;display:flex;flex-direction:column;gap:12px}
.psa-day{align-self:center;font-size:11px;font-weight:700;color:#64748b;background:#e6e9f6;border-radius:99px;padding:3px 13px}
.psa-row{display:flex;gap:8px;align-items:flex-end;animation:psaIn .32s cubic-bezier(.2,.8,.2,1) both}.psa-row.user{flex-direction:row-reverse}
.psa-mini{width:30px;height:30px;border-radius:11px;background:linear-gradient(135deg,#6366f1,#06b6d4);display:grid;place-items:center;flex:none;box-shadow:0 4px 10px -4px rgba(79,70,229,.7)}.psa-mini svg{width:20px;height:20px}
.psa-col{display:flex;flex-direction:column;gap:6px;max-width:84%;min-width:0}.psa-row.user .psa-col{align-items:flex-end}
.psa-bub{padding:10px 14px;border-radius:18px;border-bottom-left-radius:6px;background:#fff;box-shadow:0 2px 8px -3px rgba(15,23,42,.14);white-space:pre-wrap;word-break:break-word;font-size:14.5px}
.psa-row.user .psa-bub{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;border-radius:18px;border-bottom-right-radius:6px;box-shadow:0 8px 16px -8px rgba(79,70,229,.7)}
.psa-bub b{font-weight:800}.psa-bub i{opacity:.85}
.psa-bub blockquote{margin:6px 0 2px;padding:6px 10px;border-left:3px solid #a5b4fc;background:#eef2ff;border-radius:8px;color:#334155;font-size:13px}
.psa-time{font-size:10.5px;color:#94a3b8;margin:0 4px}.psa-row.user .psa-time{text-align:right}
.psa-typing{display:inline-flex;gap:4px;padding:13px 16px;background:#fff;border-radius:18px;border-bottom-left-radius:6px;box-shadow:0 2px 8px -3px rgba(15,23,42,.14)}
.psa-typing i{width:7px;height:7px;border-radius:50%;background:#818cf8;animation:psaDot 1.2s infinite ease-in-out}.psa-typing i:nth-child(2){animation-delay:.18s}.psa-typing i:nth-child(3){animation-delay:.36s}
.psa-tl{font-size:11px;color:#94a3b8;margin-left:2px}
.psa-chips{display:flex;flex-wrap:wrap;gap:7px;animation:psaIn .4s .15s both}
.psa-chip{border:1.5px solid #c7d2fe;background:#fff;color:#4338ca;border-radius:99px;padding:7px 13px;font:700 12.5px inherit;font-family:inherit;cursor:pointer;transition:all .18s}
.psa-chip:active{background:#4f46e5;border-color:#4f46e5;color:#fff;transform:scale(.96)}
.psa-act{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:13px;padding:9px 14px;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font:700 12.5px inherit;font-family:inherit;cursor:pointer;text-decoration:none;box-shadow:0 8px 14px -8px rgba(79,70,229,.8)}
.psa-act:active{transform:scale(.96)}.psa-act.alt{background:#fff;color:#4338ca;border:1.5px solid #c7d2fe;box-shadow:none}
.psa-fb{display:inline-flex;gap:2px;opacity:.6}.psa-fb.done{opacity:1}
.psa-fb button{border:0;background:none;cursor:pointer;font-size:14px;padding:2px 6px;border-radius:8px;filter:grayscale(.6)}.psa-fb button.on{background:#e0e7ff;filter:none}
.psa-card{background:#fff;border-radius:16px;padding:11px;box-shadow:0 2px 8px -3px rgba(15,23,42,.14);border:1px solid #eef0f8;animation:psaIn .4s both}
.psa-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px}
.psa-stat{background:linear-gradient(135deg,#f8f9ff,#eef2ff);border:1px solid #e0e7ff;border-radius:13px;padding:9px 11px}
.psa-stat .v{font-weight:800;font-size:15px;color:#312e81;line-height:1.25;word-break:break-word}.psa-stat .l{font-size:11px;color:#64748b;font-weight:600}
.psa-list h5{margin:0 0 6px;font-size:11.5px;text-transform:uppercase;letter-spacing:.06em;color:#64748b}
.psa-li{display:block;padding:8px 0;border-bottom:1px solid #f1f3fa;text-decoration:none;color:inherit}.psa-li:last-child{border:0}
.psa-li b{display:block;font-size:13.5px}.psa-li span{font-size:12px;color:#64748b}
.psa-stu .top{display:flex;gap:10px;align-items:center;margin-bottom:8px}.psa-stu .ini{width:42px;height:42px;border-radius:14px;background:linear-gradient(135deg,#6366f1,#a78bfa);color:#fff;display:grid;place-items:center;font-weight:800}
.psa-pill{display:inline-block;border-radius:99px;padding:1px 9px;font-size:11px;font-weight:700;background:#e2e8f0;color:#475569}.psa-pill.ok{background:#d1fae5;color:#065f46}.psa-pill.bad{background:#fee2e2;color:#b91c1c}.psa-pill.warn{background:#fef3c7;color:#92400e}
.psa-stu .kv{display:grid;grid-template-columns:auto 1fr;gap:4px 10px;font-size:12.5px}.psa-stu .kv span{color:#64748b}.psa-stu .kv b{text-align:right}
.psa-foot{flex:none;background:#fff;border-top:1px solid #e5e7f2;padding:8px 10px calc(10px + env(safe-area-inset-bottom,0px));box-shadow:0 -10px 24px -18px rgba(15,23,42,.25)}
.psa-sug{display:flex;gap:7px;overflow-x:auto;padding-bottom:7px;scrollbar-width:none}.psa-sug:empty{display:none}.psa-sug::-webkit-scrollbar{display:none}
.psa-sug .psa-chip{white-space:nowrap;flex:none;font-size:12px;border-style:dashed}
.psa-in{display:flex;align-items:flex-end;gap:6px;background:#f1f3fb;border:1.5px solid transparent;border-radius:24px;padding:5px 5px 5px 16px;transition:border-color .2s,background .2s}
.psa-in:focus-within{background:#fff;border-color:#6366f1;box-shadow:0 0 0 4px rgba(99,102,241,.12)}
.psa-in textarea{flex:1;border:0;background:none;outline:none;resize:none;font:inherit;font-size:16px;line-height:1.4;max-height:96px;padding:9px 0;min-width:0;color:#0f172a;-webkit-user-select:text;user-select:text}
.psa-send,.psa-mic{border:0;border-radius:50%;width:40px;height:40px;cursor:pointer;font-size:16px;display:grid;place-items:center;flex:none;transition:transform .15s,background .2s;padding:0}
.psa-send{background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;box-shadow:0 8px 14px -8px #4f46e5}.psa-send svg{width:19px;height:19px;fill:currentColor}.psa-send:active{transform:scale(.9)}.psa-send:disabled{opacity:.4}
.psa-mic{background:#e8eaf5}.psa-mic.rec{background:#ef4444;color:#fff;animation:psaPulse 1s infinite}
.psa-note{text-align:center;font-size:10.5px;color:#94a3b8;margin-top:6px}
@media (max-height:520px){.psa-note{display:none}}
.psa-ask{position:absolute;inset:0;z-index:5;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(15,23,42,.45);animation:psaIn .2s both}
.psa-ask div{width:100%;max-width:320px;padding:20px;border-radius:22px;background:#fff;text-align:center;box-shadow:0 24px 50px rgba(15,23,42,.4)}
.psa-ask b{display:block;font-size:16px;margin-bottom:4px}.psa-ask p{margin:0 0 16px;font-size:13px;color:#64748b}
.psa-ask button{height:44px;padding:0 20px;border-radius:22px;border:0;font:800 14px inherit;font-family:inherit;cursor:pointer;margin:0 4px}.psa-ask .y{background:linear-gradient(135deg,#ef4444,#f97316);color:#fff}.psa-ask .n{background:#eef2ff;color:#4338ca}
@keyframes psaIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
@keyframes psaDot{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-5px);opacity:1}}
@keyframes psaPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.5)}50%{box-shadow:0 0 0 8px rgba(255,255,255,0)}}
@media (prefers-reduced-motion:reduce){.psa *{animation:none!important;scroll-behavior:auto!important}}
html[data-theme=dark] .psa{background:#0b1020;color:#e5e7eb}html[data-theme=dark] .psa-bub,html[data-theme=dark] .psa-typing,html[data-theme=dark] .psa-card{background:#1a1f3b;color:#e5e7eb;border-color:rgba(255,255,255,.08)}html[data-theme=dark] .psa-foot{background:#11162d;border-color:rgba(255,255,255,.08)}html[data-theme=dark] .psa-in{background:#1a1f3b}html[data-theme=dark] .psa-in:focus-within{background:#1f2547}html[data-theme=dark] .psa-in textarea{color:#f1f5f9}html[data-theme=dark] .psa-chip{background:#1a1f3b;border-color:rgba(255,255,255,.18);color:#c7d2fe}html[data-theme=dark] .psa-day{background:#1a1f3b;color:#a3b0c4}html[data-theme=dark] .psa-stat{background:#1f2547;border-color:rgba(255,255,255,.08)}html[data-theme=dark] .psa-stat .v{color:#e0e7ff}html[data-theme=dark] .psa-ask div{background:#171c38;color:#f1f5f9}
`;
const ROBOT = '<svg viewBox="0 0 64 64" aria-hidden="true"><line x1="32" y1="9" x2="32" y2="4" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="4" r="3" fill="#fde68a"/><rect x="8" y="12" width="48" height="40" rx="13" fill="#fff"/><rect x="14" y="18" width="36" height="26" rx="9" fill="#1e1b4b"/><circle cx="25" cy="30" r="4.5" fill="#67e8f9"/><circle cx="39" cy="30" r="4.5" fill="#67e8f9"/><path d="M25 38 Q32 43 39 38" fill="none" stroke="#67e8f9" stroke-width="2.6" stroke-linecap="round"/><rect x="2" y="26" width="5" height="12" rx="2.5" fill="#fff"/><rect x="57" y="26" width="5" height="12" rx="2.5" fill="#fff"/></svg>';
const IC = {
  dev: '<svg viewBox="0 0 24 24"><path d="M3 14v-2a9 9 0 0 1 18 0v2"/><path d="M21 15a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z"/><path d="M3 15a2 2 0 0 0 2 2h1v-5H5a2 2 0 0 0-2 2z"/><path d="M18 17v1a3 3 0 0 1-3 3h-2"/></svg>',
  clear: '<svg viewBox="0 0 24 24"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>',
  close: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>',
  send: '<svg viewBox="0 0 24 24"><path d="M3.4 20.4l17.4-8a.5.5 0 0 0 0-.9L3.4 3.6a.5.5 0 0 0-.7.6L5 11l9 1-9 1-2.3 6.8a.5.5 0 0 0 .7.6z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg>'
};
const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

// tiny markdown: **bold**, _italic_, > quote, newlines
function rich(text, parent) {
  String(text).split('\n').forEach((line, i, arr) => {
    const q = /^>\s?(.*)$/.exec(line); const host = q ? parent.appendChild(el('blockquote')) : parent; const t = q ? q[1] : line;
    t.split(/(\*\*[^*]+\*\*|_[^_]+_|\*[^*]+\*)/g).forEach((p) => {
      if (!p) return;
      if (p.startsWith('**')) host.appendChild(el('b', '', p.slice(2, -2)));
      else if (p.startsWith('_') || (p.startsWith('*') && p.length > 2)) host.appendChild(el('i', '', p.slice(1, -1)));
      else host.appendChild(document.createTextNode(p));
    });
    if (!q && i < arr.length - 1) host.appendChild(document.createTextNode('\n'));
  });
}
const hhmm = (s) => { try { return new Date(String(s).replace(' ', 'T')).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); } catch (e) { return ''; } };
const dayLabel = (s) => { try { const d = new Date(String(s).replace(' ', 'T')), n = new Date(), y = new Date(Date.now() - 864e5); const same = (a, b) => a.toDateString() === b.toDateString(); return same(d, n) ? 'Today' : same(d, y) ? 'Yesterday' : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' }); } catch (e) { return ''; } };

const fine_ = () => { try { return window.matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { return false; } };
function mount(root, hooks = {}) {
  root.textContent = '';
  const wrap = el('div', 'psa'); root.appendChild(wrap);
  const head = el('div', 'psa-head'), av = el('div', 'psa-av'); av.innerHTML = ROBOT; const ti = el('div', 'psa-ti'); ti.append(el('div', 'psa-title', 'Study Buddy'), el('div', 'psa-sub', 'Online · knows your account'));
  const hb = el('div', 'psa-hbtn');
  const hbtn = (ic, label) => { const b = el('button'); b.type = 'button'; b.innerHTML = IC[ic]; b.title = label; b.setAttribute('aria-label', label); return b; };
  const bDev = hbtn('dev', 'Chat with the developer'); bDev.onclick = () => hooks.onDeveloper && hooks.onDeveloper();
  const bClr = hbtn('clear', 'Clear chat'); const bClose = hbtn('close', 'Close'); bClose.onclick = () => hooks.onClose && hooks.onClose();
  hb.append(bDev, bClr); if (hooks.onClose) hb.append(bClose); head.append(av, ti, hb);
  const body = el('div', 'psa-body'); body.setAttribute('aria-live', 'polite');
  const foot = el('div', 'psa-foot'), sug = el('div', 'psa-sug'), inb = el('div', 'psa-in'), ta = el('textarea'), mic = el('button', 'psa-mic', '🎤'), send = el('button', 'psa-send');
  send.innerHTML = IC.send; mic.innerHTML = IC.mic; send.type = mic.type = 'button'; ta.rows = 1; ta.maxLength = 500; ta.enterKeyHint = 'send'; ta.placeholder = 'Ask me anything…'; ta.setAttribute('aria-label', 'Message Study Buddy'); send.setAttribute('aria-label', 'Send'); mic.title = 'Speak';
  inb.append(ta, mic, send); foot.append(sug, inb, el('div', 'psa-note', 'Study Buddy can make mistakes — tap 👍 / 👎 and it learns')); wrap.append(head, body, foot);

  let lastDay = '', lastChips = null, busy = false;
  const toBottom = () => { body.scrollTop = body.scrollHeight; };
  const dayDivider = (at) => { const l = dayLabel(at); if (l && l !== lastDay) { lastDay = l; body.appendChild(el('div', 'psa-day', l)); } };

  function card(c) {
    if (c.type === 'stats') { const k = el('div', 'psa-card'), g = el('div', 'psa-stats'); c.items.forEach((it) => { const s = el('div', 'psa-stat'); s.append(el('div', 'v', (it.icon ? it.icon + ' ' : '') + it.value), el('div', 'l', it.label)); g.appendChild(s); }); k.appendChild(g); return k; }
    if (c.type === 'list') { const k = el('div', 'psa-card psa-list'); if (c.title) k.appendChild(el('h5', '', c.title)); c.items.forEach((it) => { const r = it.href ? el('a', 'psa-li') : el('div', 'psa-li'); if (it.href) r.href = it.href; r.append(el('b', '', it.title), el('span', '', it.sub || '')); k.appendChild(r); }); return k; }
    if (c.type === 'student') {
      const k = el('div', 'psa-card psa-stu'), top = el('div', 'top'); const ini = el('div', 'ini', (c.name || '?').split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase());
      const nm = el('div'); nm.append(el('b', '', c.name)); nm.appendChild(document.createElement('br')); nm.appendChild(el('span', 'psa-pill ' + (c.status === 'Active' ? 'ok' : c.status === 'Expired' ? 'bad' : 'warn'), c.status)); top.append(ini, nm); k.appendChild(top);
      const kv = el('div', 'kv'); const row = (a, b) => { if (b === null || b === undefined || b === '') return; kv.append(el('span', '', a), el('b', '', b)); };
      row('📞 Phone', c.phone); row('🪪 Card', c.card); row('💺 Seat', c.seat ? '#' + c.seat + (c.shifts ? ' · ' + c.shifts : '') : null); row('⏰ Expires', c.expiry ? c.expiry + (c.daysLeft !== null ? ' (' + c.daysLeft + ' d)' : '') : null); row('💰 Paid', c.paid); row('🕘 Last visit', c.lastVisit);
      k.appendChild(kv); if (c.href) { const a = el('a', 'psa-act alt', 'Open full profile →'); a.href = c.href; a.style.marginTop = '8px'; k.appendChild(a); } return k;
    }
    return el('div');
  }
  function userMsg(m, animate = true) {
    dayDivider(m.at || new Date().toISOString()); const row = el('div', 'psa-row user'); if (!animate) row.style.animation = 'none';
    const col = el('div', 'psa-col'); const b = el('div', 'psa-bub'); b.textContent = m.text; col.append(b, el('div', 'psa-time', hhmm(m.at || new Date()))); row.appendChild(col); body.appendChild(row); toBottom();
  }
  function botMsg(m, animate = true) {
    dayDivider(m.at || new Date().toISOString()); const row = el('div', 'psa-row'); if (!animate) row.style.animation = 'none';
    const col = el('div', 'psa-col'); const b = el('div', 'psa-bub'); rich(m.text, b); col.appendChild(b);
    (m.cards || []).forEach((c) => col.appendChild(card(c)));
    if ((m.actions || []).length) { const ar = el('div', 'psa-chips'); m.actions.forEach((a) => ar.appendChild(actionBtn(a, animate))); col.appendChild(ar); }
    if ((m.chips || []).length) { const cr = el('div', 'psa-chips'); m.chips.forEach((t) => { const c = el('button', 'psa-chip', t); c.type = 'button'; c.onclick = () => ask(t); cr.appendChild(c); }); col.appendChild(cr); if (lastChips) lastChips.remove(); lastChips = cr; }
    const meta = el('div', 'psa-time'); meta.textContent = hhmm(m.at || new Date()) + ' ';
    if (m.id && m.intent !== 'welcome') {
      const fb = el('span', 'psa-fb' + (m.feedback ? ' done' : '')); const up = el('button', m.feedback === 1 ? 'on' : '', '👍'), dn = el('button', m.feedback === -1 ? 'on' : '', '👎');
      const give = async (v, btn, other) => { try { await call('/assistant/feedback', 'POST', { id: m.id, value: v }); btn.classList.add('on'); other.classList.remove('on'); fb.classList.add('done'); } catch (e) {} };
      up.title = 'Good answer — remember this'; dn.title = 'Not helpful'; up.onclick = () => give(1, up, dn); dn.onclick = () => give(-1, dn, up); fb.append(up, dn); meta.appendChild(fb);
    }
    col.appendChild(meta); { const mi = el('div', 'psa-mini'); mi.innerHTML = ROBOT; row.append(mi, col); } body.appendChild(row); toBottom();
  }
  function actionBtn(a, live) {
    if (a.type === 'link') { const l = el('a', 'psa-act', a.label); l.href = a.href; if (a.auto && live) setTimeout(() => { location.href = a.href; }, 900); return l; }
    const b = el('button', 'psa-act' + (a.type === 'message' ? ' alt' : ''), a.label); b.type = 'button';
    b.onclick = async () => {
      if (a.type === 'dev_chat') hooks.onDeveloper && hooks.onDeveloper();
      else if (a.type === 'message') ask(a.text);
      else if (a.type === 'clear_history') { await call('/assistant/clear', 'POST').catch(() => {}); body.textContent = ''; lastDay = ''; lastChips = null; load(); }
    };
    return b;
  }
  function typingBubble() {
    const row = el('div', 'psa-row'); const col = el('div', 'psa-col'); const t = el('div', 'psa-typing'); t.append(el('i'), el('i'), el('i'));
    col.append(t, el('div', 'psa-tl', 'Study Buddy is thinking…')); { const mi = el('div', 'psa-mini'); mi.innerHTML = ROBOT; row.append(mi, col); } body.appendChild(row); toBottom(); av.classList.add('think'); return row;
  }

  async function ask(text) {
    text = String(text || '').trim(); if (!text || busy) return;
    busy = true; send.disabled = true; ta.value = ''; ta.style.height = ''; sug.textContent = '';
    if (lastChips) { lastChips.remove(); lastChips = null; }
    userMsg({ text, at: new Date().toISOString() });
    const t0 = Date.now(), tb = typingBubble(); let data = null, err = null;
    try { data = await call('/assistant/message', 'POST', { text }); } catch (e) { err = e; }
    const min = 450 + Math.min(1100, ((data && data.bot.text.length) || 40) * 7);      // longer answers "take longer to type"
    await new Promise((r) => setTimeout(r, Math.max(0, min - (Date.now() - t0))));
    tb.remove(); av.classList.remove('think');
    if (err) botMsg({ text: err.status === 401 ? 'Your session ended — please sign in again 🔑' : (err.message || 'Something went wrong') + ' 😕', chips: [], cards: [], actions: [], at: new Date().toISOString() });
    else botMsg(data.bot);
    busy = false; send.disabled = false; if (fine_()) ta.focus();
  }

  // type-ahead / "did you mean"
  let sugTimer = null, sugSeq = 0;
  ta.addEventListener('input', () => {
    ta.style.height = 'auto'; ta.style.height = Math.min(96, ta.scrollHeight) + 'px';
    clearTimeout(sugTimer); const q = ta.value.trim(); if (q.length < 2) { sug.textContent = ''; return; }
    sugTimer = setTimeout(async () => {
      const seq = ++sugSeq;
      try { const list = await call('/assistant/suggest?q=' + encodeURIComponent(q)); if (seq !== sugSeq) return; sug.textContent = ''; list.slice(0, 4).forEach((t) => { const c = el('button', 'psa-chip', '💡 ' + t); c.type = 'button'; c.onclick = () => ask(t); sug.appendChild(c); }); } catch (e) {}
    }, 220);
  });
  ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(ta.value); } });
  send.onclick = () => ask(ta.value);

  // voice input (where the browser supports it)
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) mic.style.display = 'none';
  else {
    let rec = null;
    mic.onclick = () => {
      if (rec) { rec.stop(); return; }
      rec = new SR(); rec.lang = 'en-IN'; rec.interimResults = true; mic.classList.add('rec');
      rec.onresult = (e) => { ta.value = Array.from(e.results).map((r) => r[0].transcript).join(' '); };
      rec.onend = () => { mic.classList.remove('rec'); const t = ta.value.trim(); rec = null; if (t) ask(t); };
      rec.onerror = () => { mic.classList.remove('rec'); rec = null; };
      rec.start();
    };
  }
  const askClear = () => new Promise((res) => {
    const o = el('div', 'psa-ask'), c = el('div'); c.append(el('b', '', 'Clear this chat?'), el('p', '', 'I will still remember your preferences.'));
    const n = el('button', 'n', 'Keep'), y = el('button', 'y', 'Clear'); n.type = y.type = 'button';
    n.onclick = () => { o.remove(); res(false); }; y.onclick = () => { o.remove(); res(true); }; c.append(n, y); o.appendChild(c); wrap.appendChild(o);
  });
  bClr.onclick = async () => { if (!(await askClear())) return; await call('/assistant/clear', 'POST').catch(() => {}); body.textContent = ''; lastDay = ''; lastChips = null; load(); };

  async function load() {
    try { const d = await call('/assistant/history'); d.messages.forEach((m) => { m.who === 'user' ? userMsg(m, false) : botMsg(m, false); }); toBottom(); }
    catch (e) { botMsg({ text: 'I could not load our chat 😕 Please refresh.', chips: [], cards: [], actions: [], at: new Date().toISOString() }); }
  }
  const fine = (() => { try { return window.matchMedia('(hover:hover) and (pointer:fine)').matches; } catch (e) { return false; } })();
  load(); if (fine) setTimeout(() => ta.focus(), 250);
  return { ask, focusSoon() { if (fine) setTimeout(() => ta.focus(), 250); }, destroy() { sugSeq++; clearTimeout(sugTimer); } };
}
window.PSW_AI = { mount };
})();
