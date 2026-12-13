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
.psa{display:flex;flex-direction:column;height:100%;min-height:0;background:#f5f6fb;font:14px/1.5 "Plus Jakarta Sans",system-ui,-apple-system,"Segoe UI",sans-serif;color:#0f172a}
.psa-head{background:linear-gradient(135deg,#4338ca,#6366f1 55%,#38bdf8);color:#fff;padding:12px 14px;display:flex;align-items:center;gap:11px}
.psa-av{width:40px;height:40px;border-radius:14px;background:rgba(255,255,255,.2);display:grid;place-items:center;font-size:22px;position:relative;flex:none}
.psa-av::after{content:"";position:absolute;right:-2px;bottom:-2px;width:11px;height:11px;border-radius:50%;background:#22c55e;border:2px solid #4f46e5}
.psa-av.think{animation:psaPulse 1.1s ease-in-out infinite}
.psa-title{font-weight:800;font-size:15px;line-height:1.2}.psa-sub{font-size:11.5px;opacity:.88}
.psa-hbtn{margin-left:auto;display:flex;gap:4px}
.psa-hbtn button{background:rgba(255,255,255,.16);border:0;color:#fff;width:32px;height:32px;border-radius:10px;cursor:pointer;font-size:15px;display:grid;place-items:center;transition:background .2s,transform .15s}
.psa-hbtn button:hover{background:rgba(255,255,255,.3);transform:translateY(-1px)}
.psa-body{flex:1;overflow-y:auto;padding:14px 12px 8px;display:flex;flex-direction:column;gap:10px;scroll-behavior:smooth}
.psa-day{align-self:center;font-size:11px;font-weight:700;color:#64748b;background:#e8eaf5;border-radius:99px;padding:2px 12px}
.psa-row{display:flex;gap:8px;align-items:flex-end;animation:psaIn .32s cubic-bezier(.2,.8,.2,1) both}.psa-row.user{flex-direction:row-reverse}
.psa-mini{width:28px;height:28px;border-radius:10px;background:linear-gradient(135deg,#6366f1,#38bdf8);display:grid;place-items:center;font-size:15px;flex:none}
.psa-col{display:flex;flex-direction:column;gap:6px;max-width:86%;min-width:0}
.psa-bub{padding:9px 13px;border-radius:16px;border-bottom-left-radius:5px;background:#fff;box-shadow:0 1px 2px rgba(15,23,42,.08);white-space:pre-wrap;word-break:break-word}
.psa-row.user .psa-bub{background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;border-radius:16px;border-bottom-right-radius:5px;box-shadow:0 3px 10px rgba(79,70,229,.3)}
.psa-bub b{font-weight:800}.psa-bub i{opacity:.85}
.psa-bub blockquote{margin:6px 0 2px;padding:6px 10px;border-left:3px solid #a5b4fc;background:#eef2ff;border-radius:8px;color:#334155;font-size:13px}
.psa-time{font-size:10px;color:#94a3b8;margin:0 4px}.psa-row.user .psa-time{text-align:right}
.psa-typing{display:inline-flex;gap:4px;padding:12px 15px;background:#fff;border-radius:16px;border-bottom-left-radius:5px;box-shadow:0 1px 2px rgba(15,23,42,.08)}
.psa-typing i{width:7px;height:7px;border-radius:50%;background:#818cf8;animation:psaDot 1.2s infinite ease-in-out}.psa-typing i:nth-child(2){animation-delay:.18s}.psa-typing i:nth-child(3){animation-delay:.36s}
.psa-tl{font-size:11px;color:#94a3b8;margin-left:2px}
.psa-chips{display:flex;flex-wrap:wrap;gap:6px;animation:psaIn .4s .15s both}
.psa-chip{border:1.5px solid #c7d2fe;background:#fff;color:#4338ca;border-radius:99px;padding:5px 12px;font:600 12.5px inherit;font-family:inherit;cursor:pointer;transition:all .18s}
.psa-chip:hover{background:#4f46e5;border-color:#4f46e5;color:#fff;transform:translateY(-1px);box-shadow:0 4px 10px rgba(79,70,229,.25)}
.psa-act{display:inline-flex;align-items:center;gap:6px;border:0;border-radius:11px;padding:8px 13px;background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff;font:700 12.5px inherit;font-family:inherit;cursor:pointer;text-decoration:none;box-shadow:0 3px 10px rgba(79,70,229,.3);transition:transform .15s}
.psa-act:hover{transform:translateY(-1px)}.psa-act.alt{background:#fff;color:#4338ca;border:1.5px solid #c7d2fe;box-shadow:none}
.psa-fb{display:inline-flex;gap:2px;opacity:.55;transition:opacity .2s}.psa-row:hover .psa-fb,.psa-fb.done{opacity:1}
.psa-fb button{border:0;background:none;cursor:pointer;font-size:14px;padding:1px 5px;border-radius:7px;filter:grayscale(.6)}.psa-fb button:hover,.psa-fb button.on{background:#e0e7ff;filter:none}
.psa-card{background:#fff;border-radius:14px;padding:10px;box-shadow:0 1px 2px rgba(15,23,42,.08);border:1px solid #eef0f8;animation:psaIn .4s both}
.psa-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:7px}
.psa-stat{background:linear-gradient(135deg,#f8f9ff,#eef2ff);border:1px solid #e0e7ff;border-radius:12px;padding:8px 10px}
.psa-stat .v{font-weight:800;font-size:15px;color:#312e81;line-height:1.25;word-break:break-word}.psa-stat .l{font-size:11px;color:#64748b;font-weight:600}
.psa-list h5{margin:0 0 6px;font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:#64748b}
.psa-li{display:block;padding:7px 0;border-bottom:1px solid #f1f3fa;text-decoration:none;color:inherit}.psa-li:last-child{border:0}
.psa-li b{display:block;font-size:13px}.psa-li span{font-size:12px;color:#64748b}a.psa-li:hover b{color:#4f46e5}
.psa-stu .top{display:flex;gap:10px;align-items:center;margin-bottom:8px}.psa-stu .ini{width:40px;height:40px;border-radius:13px;background:linear-gradient(135deg,#6366f1,#a78bfa);color:#fff;display:grid;place-items:center;font-weight:800}
.psa-pill{display:inline-block;border-radius:99px;padding:1px 9px;font-size:11px;font-weight:700;background:#e2e8f0;color:#475569}.psa-pill.ok{background:#d1fae5;color:#065f46}.psa-pill.bad{background:#fee2e2;color:#b91c1c}.psa-pill.warn{background:#fef3c7;color:#92400e}
.psa-stu .kv{display:grid;grid-template-columns:auto 1fr;gap:3px 10px;font-size:12.5px}.psa-stu .kv span{color:#64748b}.psa-stu .kv b{text-align:right}
.psa-foot{background:#fff;border-top:1px solid #e5e7f2;padding:8px 10px 10px}
.psa-sug{display:flex;gap:6px;overflow-x:auto;padding-bottom:6px;scrollbar-width:none}.psa-sug:empty{display:none}.psa-sug::-webkit-scrollbar{display:none}
.psa-sug .psa-chip{white-space:nowrap;flex:none;font-size:12px;border-style:dashed}
.psa-in{display:flex;align-items:flex-end;gap:6px;background:#f1f3fb;border:1.5px solid transparent;border-radius:16px;padding:5px 5px 5px 12px;transition:border-color .2s,background .2s}
.psa-in:focus-within{background:#fff;border-color:#6366f1;box-shadow:0 0 0 4px rgba(99,102,241,.12)}
.psa-in textarea{flex:1;border:0;background:none;outline:none;resize:none;font:inherit;max-height:96px;padding:6px 0;min-width:0}
.psa-send,.psa-mic{border:0;border-radius:12px;width:36px;height:36px;cursor:pointer;font-size:16px;display:grid;place-items:center;flex:none;transition:transform .15s,background .2s}
.psa-send{background:linear-gradient(135deg,#4f46e5,#6366f1);color:#fff}.psa-send:active{transform:scale(.9)}.psa-send:disabled{opacity:.4}
.psa-mic{background:#e8eaf5}.psa-mic.rec{background:#ef4444;color:#fff;animation:psaPulse 1s infinite}
.psa-note{text-align:center;font-size:10.5px;color:#94a3b8;margin-top:6px}
@keyframes psaIn{from{opacity:0;transform:translateY(10px) scale(.98)}to{opacity:1;transform:none}}
@keyframes psaDot{0%,60%,100%{transform:translateY(0);opacity:.45}30%{transform:translateY(-5px);opacity:1}}
@keyframes psaPulse{0%,100%{box-shadow:0 0 0 0 rgba(255,255,255,.5)}50%{box-shadow:0 0 0 8px rgba(255,255,255,0)}}
@media (prefers-reduced-motion:reduce){.psa *{animation:none!important;scroll-behavior:auto!important}}
`;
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

function mount(root, hooks = {}) {
  root.textContent = '';
  const wrap = el('div', 'psa'); root.appendChild(wrap);
  const head = el('div', 'psa-head'), av = el('div', 'psa-av', '🤖'); const ti = el('div'); ti.append(el('div', 'psa-title', 'Study Buddy'), el('div', 'psa-sub', 'Knows your account · private · learns from you'));
  const hb = el('div', 'psa-hbtn');
  const bDev = el('button', '', '👨‍💻'); bDev.title = 'Chat with the developer'; bDev.onclick = () => hooks.onDeveloper && hooks.onDeveloper();
  const bClr = el('button', '', '🧹'); bClr.title = 'Clear chat'; const bClose = el('button', '', '×'); bClose.title = 'Close'; bClose.style.fontSize = '20px'; bClose.onclick = () => hooks.onClose && hooks.onClose();
  hb.append(bDev, bClr, bClose); head.append(av, ti, hb);
  const body = el('div', 'psa-body'); body.setAttribute('aria-live', 'polite');
  const foot = el('div', 'psa-foot'), sug = el('div', 'psa-sug'), inb = el('div', 'psa-in'), ta = el('textarea'), mic = el('button', 'psa-mic', '🎤'), send = el('button', 'psa-send', '➤');
  ta.rows = 1; ta.maxLength = 500; ta.placeholder = 'Ask me anything…'; ta.setAttribute('aria-label', 'Message Study Buddy'); send.setAttribute('aria-label', 'Send'); mic.title = 'Speak';
  inb.append(ta, mic, send); foot.append(sug, inb, el('div', 'psa-note', 'Study Buddy can make mistakes — tap 👍 / 👎 and it learns.')); wrap.append(head, body, foot);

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
    col.appendChild(meta); row.append(el('div', 'psa-mini', '🤖'), col); body.appendChild(row); toBottom();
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
    col.append(t, el('div', 'psa-tl', 'Study Buddy is thinking…')); row.append(el('div', 'psa-mini', '🤖'), col); body.appendChild(row); toBottom(); av.classList.add('think'); return row;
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
    busy = false; send.disabled = false; ta.focus();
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
  bClr.onclick = async () => { if (!confirm('Clear this chat? (I will still remember your preferences.)')) return; await call('/assistant/clear', 'POST').catch(() => {}); body.textContent = ''; lastDay = ''; lastChips = null; load(); };

  async function load() {
    try { const d = await call('/assistant/history'); d.messages.forEach((m) => { m.who === 'user' ? userMsg(m, false) : botMsg(m, false); }); toBottom(); }
    catch (e) { botMsg({ text: 'I could not load our chat 😕 Please refresh.', chips: [], cards: [], actions: [], at: new Date().toISOString() }); }
  }
  load(); setTimeout(() => ta.focus(), 250);
  return { ask, destroy() { sugSeq++; clearTimeout(sugTimer); } };
}
window.PSW_AI = { mount };
})();
