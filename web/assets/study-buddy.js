/* Study Space — "Study Buddy" chat window (floating robot button + chat panel).
 *
 * Talks to the assistant API that already exists on the server:
 *   GET /assistant/history · POST /assistant/message · POST /assistant/feedback · GET /assistant/suggest · POST /assistant/clear
 * It is loaded automatically by platform-widget.js for signed-in students, staff and center admins
 * (nothing appears for visitors who are not signed in). Built with textContent only — nothing the
 * server sends is ever interpreted as HTML.
 *
 * From any page you can also call:  StudyBuddy.open()  ·  StudyBuddy.ask("revenue today")
 */
(() => {
'use strict';
if (window.StudyBuddy) return;

const BASE = (typeof API_BASE !== 'undefined' && API_BASE) ? API_BASE : '/api';
const csrf = () => decodeURIComponent((document.cookie.match(/(?:^|; )csrf_token=([^;]+)/) || [])[1] || '');
async function call(path, method = 'GET', body) {
  const h = { 'Content-Type': 'application/json' };
  if (method !== 'GET') h['X-CSRF-Token'] = csrf();
  const res = await fetch(BASE + path + (method === 'GET' ? (path.includes('?') ? '&' : '?') + '_=' + Date.now() : ''),
    { method, headers: h, credentials: 'include', cache: 'no-store', body: body ? JSON.stringify(body) : undefined });
  let j = {}; try { j = await res.json(); } catch (e) {}
  if (!res.ok || j.success === false) { const e = new Error(j.message || 'Something went wrong'); e.status = res.status; throw e; }
  return j.data;
}
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined && text !== null) e.textContent = text; return e; };
const safeHref = (h) => (typeof h === 'string' && /^\/(?!\/)[\w\-./?=&%#]*$/.test(h)) ? h : null;

const ROBOT = '<svg viewBox="0 0 64 64" width="30" height="30" aria-hidden="true"><line x1="32" y1="9" x2="32" y2="3" stroke="#fff" stroke-width="3" stroke-linecap="round"/><circle cx="32" cy="3.5" r="3" fill="#fbbf24"/><rect x="8" y="12" width="48" height="40" rx="12" fill="#fff"/><rect x="14" y="18" width="36" height="26" rx="8" fill="#0b2f3a"/><circle cx="25" cy="30" r="4.5" fill="#7ff0d8"/><circle cx="39" cy="30" r="4.5" fill="#7ff0d8"/><path d="M25 38 Q32 43 39 38" fill="none" stroke="#7ff0d8" stroke-width="2.5" stroke-linecap="round"/><rect x="2" y="26" width="5" height="12" rx="2.5" fill="#fff"/><rect x="57" y="26" width="5" height="12" rx="2.5" fill="#fff"/></svg>';

const CSS = `
.sb-btn{position:fixed;right:16px;bottom:152px;z-index:9990;width:54px;height:54px;border-radius:50%;border:0;background:#0f9d8a;cursor:pointer;display:grid;place-items:center;box-shadow:0 8px 24px rgba(15,157,138,.45);transition:transform .15s}
.sb-btn:hover{transform:scale(1.07);background:#0b8a79}
.sb-tip{position:fixed;right:78px;bottom:166px;z-index:9989;background:#0b2f3a;color:#fff;padding:7px 12px;border-radius:12px;font:600 12.5px/1.3 system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.2);max-width:200px}
.sb-panel{position:fixed;right:16px;bottom:86px;z-index:9992;width:min(390px,calc(100vw - 24px));height:min(600px,calc(100vh - 110px));background:#fff;color:#0f172a;border-radius:18px;box-shadow:0 18px 50px rgba(2,6,23,.35);display:flex;flex-direction:column;overflow:hidden;font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
.sb-head{display:flex;align-items:center;gap:10px;padding:12px 14px;background:#0f9d8a;color:#fff}
.sb-head .av{width:38px;height:38px;border-radius:50%;background:#0b6f62;display:grid;place-items:center;flex:none}
.sb-head b{display:block;font-size:15px}.sb-head small{opacity:.9;font-size:12px}
.sb-head .sp{flex:1;min-width:0}
.sb-ic{background:rgba(255,255,255,.18);border:0;color:#fff;width:32px;height:32px;border-radius:9px;cursor:pointer;font-size:16px;line-height:1}
.sb-ic:hover{background:rgba(255,255,255,.3)}
.sb-body{flex:1;overflow-y:auto;padding:12px;background:#f1f7f6;display:flex;flex-direction:column;gap:10px}
.sb-row{display:flex;flex-direction:column;max-width:92%}
.sb-row.me{align-self:flex-end;align-items:flex-end}.sb-row.bot{align-self:flex-start}
.sb-msg{padding:9px 12px;border-radius:14px;white-space:pre-wrap;word-break:break-word}
.sb-row.me .sb-msg{background:#0f9d8a;color:#fff;border-bottom-right-radius:4px}
.sb-row.bot .sb-msg{background:#fff;border:1px solid #dbe7e5;border-bottom-left-radius:4px}
.sb-msg b{font-weight:700}
.sb-cards{display:flex;flex-direction:column;gap:8px;margin-top:6px;width:100%}
.sb-stats{display:grid;grid-template-columns:repeat(2,1fr);gap:6px}
.sb-stat{background:#fff;border:1px solid #dbe7e5;border-radius:12px;padding:8px 10px}
.sb-stat .v{font-weight:800;font-size:16px}.sb-stat .l{font-size:11.5px;color:#64748b}
.sb-list{background:#fff;border:1px solid #dbe7e5;border-radius:12px;overflow:hidden}
.sb-list h4{margin:0;padding:8px 10px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:#0b6f62;background:#e6f4f1}
.sb-li{display:block;padding:8px 10px;border-top:1px solid #eef3f2;color:inherit;text-decoration:none}
.sb-li b{display:block;font-size:13.5px}.sb-li span{font-size:12px;color:#64748b}
a.sb-li:hover{background:#f4fbf9}
.sb-stud{background:#fff;border:1px solid #dbe7e5;border-radius:12px;padding:10px 12px}
.sb-stud .n{font-weight:800;font-size:15px}.sb-stud .r{font-size:12.5px;color:#475569;margin-top:3px}
.sb-pill{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;background:#d1fae5;color:#065f46;margin-left:6px;vertical-align:middle}
.sb-pill.bad{background:#fee2e2;color:#991b1b}
.sb-acts,.sb-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.sb-act{border:0;background:#0b6f62;color:#fff;border-radius:99px;padding:6px 12px;font:600 12.5px system-ui;cursor:pointer;text-decoration:none;display:inline-block}
.sb-act:hover{background:#095c52}
.sb-chip{border:1px solid #0f9d8a;background:#fff;color:#0b6f62;border-radius:99px;padding:5px 11px;font:600 12.5px system-ui;cursor:pointer}
.sb-chip:hover{background:#e6f4f1}
.sb-fb{display:flex;gap:4px;margin-top:4px}
.sb-fb button{border:0;background:none;cursor:pointer;font-size:13px;opacity:.55;padding:2px 4px}
.sb-fb button:hover{opacity:1}
.sb-fb .done{font-size:11.5px;color:#64748b}
.sb-typing{align-self:flex-start;background:#fff;border:1px solid #dbe7e5;border-radius:14px;padding:9px 14px;color:#64748b}
.sb-sug{display:flex;gap:6px;flex-wrap:wrap;padding:6px 10px 0;background:#fff}
.sb-foot{display:flex;gap:8px;padding:10px;background:#fff;border-top:1px solid #e2e8f0}
.sb-foot input{flex:1;min-width:0;border:1px solid #cbd5e1;border-radius:12px;padding:10px 12px;font:14px system-ui;outline:none}
.sb-foot input:focus{border-color:#0f9d8a;box-shadow:0 0 0 3px rgba(15,157,138,.18)}
.sb-send{border:0;background:#0f9d8a;color:#fff;border-radius:12px;padding:0 16px;font:700 14px system-ui;cursor:pointer}
.sb-send:disabled{opacity:.5;cursor:default}
@media(max-width:640px){.sb-btn{bottom:144px;right:12px}.sb-panel{right:8px;bottom:78px;height:min(600px,calc(100vh - 96px))}}`;

let btn = null, tip = null, panel = null, body = null, input = null, sendBtn = null, sugBox = null;
let role = '', histP = null, busy = false, sugTimer = null;

// ---------- tiny markdown: **bold**, *italic*, line breaks ----------
function rich(text) {
  const frag = document.createDocumentFragment();
  String(text == null ? '' : text).split(/(\*\*[^*\n]+\*\*|\*[^*\n]+\*)/g).forEach((part) => {
    if (!part) return;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) frag.appendChild(el('b', '', part.slice(2, -2)));
    else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) frag.appendChild(el('i', '', part.slice(1, -1)));
    else frag.appendChild(document.createTextNode(part));
  });
  return frag;
}
const scrollDown = () => { if (body) body.scrollTop = body.scrollHeight; };

// ---------- cards ----------
function renderCard(c) {
  if (!c || typeof c !== 'object') return null;
  if (c.type === 'stats' && Array.isArray(c.items)) {
    const g = el('div', 'sb-stats');
    c.items.forEach((it) => { const s = el('div', 'sb-stat'); s.appendChild(el('div', 'v', ((it.icon ? it.icon + ' ' : '') + (it.value == null ? '–' : it.value)))); s.appendChild(el('div', 'l', it.label || '')); g.appendChild(s); });
    return g;
  }
  if (c.type === 'list' && Array.isArray(c.items)) {
    const box = el('div', 'sb-list'); if (c.title) box.appendChild(el('h4', '', c.title));
    c.items.forEach((it) => {
      const h = safeHref(it.href); const row = el(h ? 'a' : 'div', 'sb-li'); if (h) row.href = h;
      row.appendChild(el('b', '', it.title || '')); if (it.sub) row.appendChild(el('span', '', it.sub)); box.appendChild(row);
    });
    return box;
  }
  if (c.type === 'student') {
    const box = el('div', 'sb-stud'); const n = el('div', 'n', c.name || 'Student');
    const st = el('span', 'sb-pill' + (c.status === 'Active' ? '' : ' bad'), c.status || ''); n.appendChild(st); box.appendChild(n);
    const line = (t) => { if (t) box.appendChild(el('div', 'r', t)); };
    line([c.phone ? '📞 ' + c.phone : '', c.card ? '🪪 ' + c.card : ''].filter(Boolean).join('  ·  '));
    line([c.seat ? '💺 Seat ' + c.seat : '', c.shifts ? '🕘 ' + c.shifts : ''].filter(Boolean).join('  ·  '));
    line(c.expiry ? '📅 Expires ' + c.expiry + (c.daysLeft != null ? ' (' + c.daysLeft + ' day(s))' : '') : '');
    line([c.paid ? '💳 Paid ' + c.paid : '', c.lastVisit ? '🙋 Last visit ' + c.lastVisit : ''].filter(Boolean).join('  ·  '));
    const h = safeHref(c.href); if (h) { const a = el('a', 'sb-act', 'Open profile'); a.href = h; a.style.marginTop = '8px'; box.appendChild(a); }
    return box;
  }
  return null;
}

// ---------- one message ----------
function contactPath() { return role === 'student' ? '/student/contact.html' : '/admin/contact.html'; }
function openDeveloper() {
  const b = document.querySelector('.psw-btn');
  if (b) { closePanel(); b.click(); } else location.href = contactPath();
}
function runAction(a) {
  if (!a || typeof a !== 'object') return;
  if (a.type === 'link') { const h = safeHref(a.href); if (h) location.href = h; }
  else if (a.type === 'message') send(a.text || a.label || '');
  else if (a.type === 'dev_chat') openDeveloper();
  else if (a.type === 'clear_history') {
    call('/assistant/clear', 'POST').then(() => { body.textContent = ''; histP = null; loadHistory(); }).catch((e) => addBot({ text: e.message }));
  }
}
function addUser(text) {
  if (!body) return;
  const r = el('div', 'sb-row me'); r.appendChild(el('div', 'sb-msg', text)); body.appendChild(r); scrollDown();
}
function addBot(m, isLast) {
  if (!body) return;
  body.querySelectorAll('.sb-chips').forEach((c) => c.remove());
  const r = el('div', 'sb-row bot'); const bub = el('div', 'sb-msg'); bub.appendChild(rich(m.text)); r.appendChild(bub);
  if (Array.isArray(m.cards) && m.cards.length) { const w = el('div', 'sb-cards'); m.cards.forEach((c) => { const n = renderCard(c); if (n) w.appendChild(n); }); if (w.childNodes.length) r.appendChild(w); }
  const acts = (Array.isArray(m.actions) ? m.actions : []).filter((a) => a && a.label && ['link', 'message', 'dev_chat', 'clear_history'].includes(a.type));
  if (acts.length) { const w = el('div', 'sb-acts'); acts.forEach((a) => { const b = el('button', 'sb-act', a.label); b.type = 'button'; b.onclick = () => runAction(a); w.appendChild(b); }); r.appendChild(w); }
  if (m.id && m.intent && m.intent !== 'welcome') {
    const fb = el('div', 'sb-fb'); const up = el('button', '', '👍'), down = el('button', '', '👎'); up.type = down.type = 'button'; up.title = 'Good answer'; down.title = 'Not helpful';
    const rate = (v) => { fb.textContent = ''; fb.appendChild(el('span', 'done', 'Thanks!')); call('/assistant/feedback', 'POST', { id: m.id, value: v }).catch(() => {}); };
    up.onclick = () => rate(1); down.onclick = () => rate(-1); fb.append(up, down);
    if (m.feedback === 1 || m.feedback === -1) { fb.textContent = ''; fb.appendChild(el('span', 'done', m.feedback === 1 ? '👍' : '👎')); }
    r.appendChild(fb);
  }
  if (isLast && Array.isArray(m.chips) && m.chips.length) {
    const w = el('div', 'sb-chips'); m.chips.slice(0, 6).forEach((t) => { const b = el('button', 'sb-chip', String(t)); b.type = 'button'; b.onclick = () => send(String(t)); w.appendChild(b); }); r.appendChild(w);
  }
  body.appendChild(r); scrollDown();
  const auto = acts.find((a) => a.type === 'link' && a.auto && safeHref(a.href));
  if (auto && isLast === 'live') setTimeout(() => { location.href = auto.href; }, 900);
}

// ---------- talking to the server ----------
function setBusy(v) { busy = v; if (sendBtn) sendBtn.disabled = v; }
function loadHistory() {
  if (!histP) histP = fetchHistory();
  return histP;
}
async function fetchHistory() {
  const hold = el('div', 'sb-typing', 'Loading…'); body.appendChild(hold);
  try {
    const d = await call('/assistant/history'); role = d.role || role; hold.remove(); if (!body) { histP = null; return; }
    const list = Array.isArray(d.messages) ? d.messages : [];
    list.forEach((m, i) => { if (m.who === 'user') addUser(m.text); else addBot(m, i === list.length - 1); });
    if (!list.length) addBot({ text: 'Hi! 👋 I am **Study Buddy**. Ask me anything about your center.' }, true);
  } catch (e) {
    histP = null; hold.remove();
    addBot({ text: e.status === 403 ? 'Study Buddy is available for students and study-center staff.' : 'I could not load right now 😕 Please close and open me again.' });
  }
}
async function send(text) {
  text = String(text || '').trim(); if (!text || busy) return;
  if (!panel) openPanel();
  await loadHistory();
  if (!body) return;
  input.value = ''; sugBox.textContent = ''; addUser(text); setBusy(true);
  const typing = el('div', 'sb-typing', 'Study Buddy is typing…'); body.appendChild(typing); scrollDown();
  try {
    const d = await call('/assistant/message', 'POST', { text }); typing.remove(); addBot(d.bot, 'live');
  } catch (e) { typing.remove(); addBot({ text: e.message || 'Something went wrong. Please try again.' }); }
  setBusy(false); if (input) input.focus();
}
function suggest() {
  clearTimeout(sugTimer); const q = input.value.trim(); sugBox.textContent = ''; if (q.length < 2) return;
  sugTimer = setTimeout(async () => {
    try {
      const d = await call('/assistant/suggest?q=' + encodeURIComponent(q)); if (input.value.trim() !== q) return;
      (Array.isArray(d) ? d : []).slice(0, 3).forEach((s) => { const t = typeof s === 'string' ? s : (s && s.text) || ''; if (!t) return; const b = el('button', 'sb-chip', t); b.type = 'button'; b.onclick = () => send(t); sugBox.appendChild(b); });
    } catch (e) {}
  }, 300);
}

// ---------- panel ----------
function openPanel() {
  if (panel) return;
  if (tip) { tip.remove(); tip = null; }
  panel = el('div', 'sb-panel'); panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Study Buddy chat');
  const head = el('div', 'sb-head'); const av = el('div', 'av'); av.innerHTML = ROBOT; head.appendChild(av);
  const sp = el('div', 'sp'); sp.appendChild(el('b', '', 'Study Buddy')); sp.appendChild(el('small', '', 'Your study-center assistant')); head.appendChild(sp);
  const clr = el('button', 'sb-ic', '🧹'); clr.type = 'button'; clr.title = 'Clear chat'; clr.onclick = () => send('clear chat');
  const x = el('button', 'sb-ic', '×'); x.type = 'button'; x.title = 'Close'; x.setAttribute('aria-label', 'Close'); x.onclick = closePanel; head.append(clr, x);
  body = el('div', 'sb-body'); sugBox = el('div', 'sb-sug');
  const foot = el('div', 'sb-foot'); input = el('input'); input.type = 'text'; input.maxLength = 500; input.placeholder = 'Ask Study Buddy…'; input.autocomplete = 'off';
  sendBtn = el('button', 'sb-send', 'Send'); sendBtn.type = 'button';
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); send(input.value); } });
  input.addEventListener('input', suggest); sendBtn.onclick = () => send(input.value); foot.append(input, sendBtn);
  panel.append(head, body, sugBox, foot); document.body.appendChild(panel);
  if (btn) btn.style.display = 'none';
  histP = null; loadHistory().then(() => input && input.focus());
}
function closePanel() {
  if (panel) panel.remove(); panel = body = input = sendBtn = sugBox = null; histP = null;
  if (btn) btn.style.display = '';
}

// ---------- start ----------
function start() {
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  btn = el('button', 'sb-btn'); btn.type = 'button'; btn.title = 'Ask Study Buddy'; btn.setAttribute('aria-label', 'Ask Study Buddy'); btn.innerHTML = ROBOT;
  btn.onclick = openPanel; document.body.appendChild(btn);
  try {
    if (!sessionStorage.getItem('sb-tip')) {
      sessionStorage.setItem('sb-tip', '1'); tip = el('div', 'sb-tip', 'Hi! Ask me about fees, seats, students…'); document.body.appendChild(tip);
      setTimeout(() => { if (tip) { tip.remove(); tip = null; } }, 6000);
    }
  } catch (e) {}
}
window.StudyBuddy = { open: openPanel, close: closePanel, ask: (t) => { openPanel(); return send(t); } };
if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
