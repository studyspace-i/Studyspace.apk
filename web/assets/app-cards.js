/* Study Space - compact student card + "Sort & filter" sheet (app).
   Colour of the left edge / pill = how overdue (no legend needed - it is self-explanatory). */
(function () {
  "use strict";
  var E = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (n) { return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN"); };
  var dshort = function (v) { var d = new Date(String(v || "").replace(" ", "T")); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); };
  function tone(d) {
    d = Number(d);
    if (d < -30) return { bar: "#7F0000", bg: "#fdf2f2", pill: "#7F0000", fg: "#fff", dot: "#7F0000" };
    if (d < -14) return { bar: "#DC2626", bg: "#fef4f4", pill: "#DC2626", fg: "#fff", dot: "#DC2626" };
    if (d < -7) return { bar: "#EF4444", bg: "#fef7f7", pill: "#EF4444", fg: "#fff", dot: "#EF4444" };
    if (d < 0) return { bar: "#FCA5A5", bg: "#fffafa", pill: "#fecaca", fg: "#7F1D1D", dot: "#FCA5A5" };
    if (d <= 3) return { bar: "#fb923c", bg: "#fff9f3", pill: "#fed7aa", fg: "#7c2d12", dot: "#fb923c" };
    if (d <= 7) return { bar: "#fbbf24", bg: "#fffdf4", pill: "#fef3c7", fg: "#78350f", dot: "#fbbf24" };
    return { bar: "#e2e8f0", bg: "#fff", pill: "#f1f5f9", fg: "#475569", dot: "#cbd5e1" };
  }
  function daysText(d) { d = Number(d); return d < 0 ? (-d) + " d overdue" : d === 0 ? "Expires today" : d + " d left"; }

  var css = ".xc{position:relative;margin-bottom:8px;padding:9px 10px 9px 14px;border-radius:16px;border:1px solid rgba(15,23,42,.06);box-shadow:inset 4px 0 0 var(--bar),0 6px 14px -12px rgba(30,27,75,.5);content-visibility:auto;contain-intrinsic-size:auto 118px}" +
    ".xc.in{animation:xcIn .32s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 24ms)}@keyframes xcIn{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}" +
    ".xc-top{display:flex;align-items:center;gap:9px}.xc-id{flex:1;min-width:0}.xc-id b{display:block;font-size:14px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xc-id small{display:block;font-size:11px;color:#64748b;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".xc-pill{flex:none;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap}" +
    ".xc-fin{display:flex;align-items:center;margin-top:8px;border-radius:11px;background:rgba(255,255,255,.9);border:1px solid rgba(15,23,42,.06);overflow:hidden}.xc-fin span{flex:1;min-width:0;padding:5px 4px;text-align:center;font-size:10px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:#94a3b8;border-right:1px solid rgba(15,23,42,.06)}.xc-fin span:last-child{border:0}.xc-fin b{display:block;font-size:13.5px;letter-spacing:0;text-transform:none;font-weight:800;color:#0f172a;margin-top:1px}.xc-fin .p b{color:#059669}.xc-fin .d b{color:#dc2626}.xc-fin .d.ok b{color:#059669}" +
    ".xc-meta{display:flex;gap:4px 12px;align-items:center;margin-top:7px;font-size:11.5px;color:#475569;white-space:nowrap;overflow:hidden}.xc-meta span{overflow:hidden;text-overflow:ellipsis}" +
    ".xc-act{display:flex;align-items:center;gap:5px;margin-top:8px}.xc-act button,.xc-act a,.xc-act .wa-cell a,.xc-act .wa-cell span{display:inline-flex!important;align-items:center;justify-content:center;gap:4px;height:27px!important;min-height:27px!important;box-shadow:none;padding:0 10px!important;border-radius:14px!important;font-size:11.5px!important;font-weight:800!important;border:0;cursor:pointer;text-decoration:none;font-family:inherit;white-space:nowrap;transition:transform .12s}.xc-act button:active,.xc-act a:active{transform:scale(.94)}" +
    ".xc-act .call{background:#dcfce7;color:#047857}.xc{cursor:pointer;-webkit-tap-highlight-color:rgba(99,102,241,.12)}.xc:active{filter:brightness(.97)}.xc-act .renew{background:linear-gradient(135deg,#059669,#10b981);color:#fff}.xc-act .bill{background:#eef2ff;color:#4338ca}.xc-act .view{background:#f1f5f9;color:#334155}.xc-act .left{background:#fff;color:#dc2626;box-shadow:inset 0 0 0 1.5px #fecaca}.xc-act .wa-cell{display:inline-flex}.xc-act .wa-cell a{background:#22c55e!important;color:#fff!important;box-shadow:none!important}.xc-act .wa-cell span{background:#e2e8f0!important;color:#94a3b8!important}.xc-act .more{margin-left:auto;width:27px!important;padding:0!important;background:#f1f5f9;color:#475569}" +
    ".xc-more{display:none;margin-top:8px;padding:8px 10px;border-radius:12px;background:rgba(255,255,255,.85);font-size:11.5px;color:#475569;line-height:1.6}.xc.open .xc-more{display:block}.xc-more select{width:100%;height:30px;margin-top:6px;border:1px solid #e2e8f0;border-radius:15px;padding:0 10px;font-size:12px;background:#fff}" +
    ".xc-grp{display:flex;align-items:center;gap:7px;margin:12px 4px 6px;font-size:10.5px;font-weight:900;letter-spacing:.07em;text-transform:uppercase;color:#64748b}.xc-grp i{width:8px;height:8px;border-radius:50%;flex:none}.xc-grp em{margin-left:auto;font-style:normal;color:#dc2626}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  /** o: {mid,sid,name,user,card,seat,shifts,start,expiry,days,fee,paid,due,extraDays,ifLeft,monthsDue,phone,parentPhone,parentName,idx,left,hl,tones,waHtml} */
  function card(o) {
    var t = o.days == null ? { bar: "#e2e8f0", bg: "#fff", pill: "#f1f5f9", fg: "#475569" } : tone(o.days), due = Number(o.due) || 0, hasMoney = o.fee != null;
    var av = (typeof avatarHtml === "function" && o.user) ? '<span style="flex:none">' + avatarHtml(o.user, 34) + "</span>" : "";
    var sub = [o.card || "", o.seat != null ? "Seat #" + o.seat : "", String(o.shifts || "").replace(/\s*\(.*?\)/g, "")].filter(Boolean).join(" · ");
    var left = (Number(o.extraDays) > 0 && Number(o.ifLeft) > 0) ? "If he leaves today: <b>" + rs(o.ifLeft) + "</b> (" + o.extraDays + " extra day" + (o.extraDays > 1 ? "s" : "") + ")<br>" : "";
    var more = left + (o.parentPhone ? "👪 Parent: " + E(o.parentPhone) + (o.parentName ? " (" + E(o.parentName) + ")" : "") + "<br>" : "") + (o.monthsDue ? "Unpaid months: <b>" + o.monthsDue + "</b><br>" : "") + (o.start ? "Joined " + dshort(o.start) : "");
    return '<div class="xc' + (o.idx != null && o.idx < 14 ? " in" : "") + '" data-mid="' + E(o.mid) + '" data-sid="' + E(o.sid) + '" style="--bar:' + t.bar + ";--i:" + Math.min(o.idx || 0, 12) + ";background:" + t.bg + '">' +
      '<div class="xc-top">' + av + '<div class="xc-id"><b>' + (o.hl || E(o.name)) + "</b><small>" + E(sub) + "</small></div>" +
      (o.days == null ? "" : '<span class="xc-pill" style="background:' + t.pill + ";color:" + t.fg + '">' + daysText(o.days) + "</span>") + "</div>" +
      (hasMoney ? '<div class="xc-fin"><span>Fee<b>' + rs(o.fee) + '</b></span><span class="p">Paid<b>' + rs(o.paid) + '</b></span><span class="d ' + (due > 0 ? "" : "ok") + '">Due<b>' + (due > 0 ? rs(due) : "Nil") + "</b></span></div>" : "") +
      '<div class="xc-meta">' + (o.expiry ? "<span>📅 " + dshort(o.start) + " → <b>" + dshort(o.expiry) + "</b></span>" : "") + "<span>📞 " + E(o.phone || "–") + "</span></div>" +
      '<div class="xc-act">' + (o.mid ? '<button type="button" class="renew" data-act="renew">Renew</button>' : "") + '<button type="button" class="bill" data-act="bill">Bill</button>' +
      (o.waHtml ? '<span class="wa-cell">' + o.waHtml + "</span>" : o.tones ? '<span class="wa-cell"></span>' : "") +
      (String(o.phone || "").replace(/\D/g, "").length >= 10 ? '<a class="call" href="tel:' + E(String(o.phone).replace(/[^\d+]/g, "")) + '" aria-label="Call ' + E(o.name) + '">📞 Call</a>' : "") + '<a class="view" href="/admin/student-detail.html?id=' + E(o.sid) + '">View</a>' + (o.left ? "" : '<button type="button" class="left" data-act="left">Left</button>') +
      '<button type="button" class="more" data-act="more" aria-label="More">⌄</button></div>' +
      '<div class="xc-more">' + more + (o.tones ? '<select class="tone-select" aria-label="Message style">' + o.tones + "</select>" : "") + "</div></div>";
  }
  // tap anywhere on a card (not on a button / link) opens the full profile
  document.addEventListener("click", function (e) {
    var c = e.target.closest && e.target.closest(".xc"); if (!c || e.defaultPrevented) return;
    if (e.target.closest("a,button,select,input,label,.xc-more")) return;
    var v = c.querySelector("a.view"); if (v) v.click();
  });
  // expand / collapse the extra details of a card (works for every list that uses card())
  document.addEventListener("click", function (e) { var b = e.target.closest && e.target.closest('.xc [data-act="more"]'); if (b) { var c = b.closest(".xc"); c.classList.toggle("open"); b.textContent = c.classList.contains("open") ? "⌃" : "⌄"; } });

  /** "Sort & filter" bottom sheet. cfg: {title, sections:[{key,label,options:[{v,label,count,dot}]}], value:{key:v}, onChange(value), resultText()} */
  var fcss = ".sf-back{position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,.45);display:flex;align-items:flex-end;justify-content:center;animation:sfF .2s both}.sf-box{width:100%;max-width:520px;max-height:82vh;overflow:auto;background:#fff;border-radius:26px 26px 0 0;padding:14px 16px calc(16px + env(safe-area-inset-bottom,0px));animation:sfU .3s cubic-bezier(.2,.9,.3,1) both}@keyframes sfF{from{opacity:0}to{opacity:1}}@keyframes sfU{from{transform:translateY(40px);opacity:.4}to{transform:none;opacity:1}}" +
    ".sf-h{display:flex;align-items:center;justify-content:space-between;margin-bottom:4px}.sf-h b{font-size:16px;color:#0f172a}.sf-h button{border:0;background:none;color:#6366f1;font-weight:800;font-size:13px;padding:6px}.sf-s{margin-top:12px;font-size:10.5px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}.sf-o{display:flex;flex-wrap:wrap;gap:7px;margin-top:7px}" +
    ".sf-o button{display:inline-flex;align-items:center;gap:6px;height:34px;padding:0 12px;border-radius:17px;border:1.5px solid #e2e8f0;background:#fff;color:#334155;font-size:12.5px;font-weight:700;cursor:pointer;font-family:inherit;transition:transform .12s}.sf-o button:active{transform:scale(.95)}.sf-o button.on{border-color:#4f46e5;background:#eef2ff;color:#3730a3}.sf-o i{width:9px;height:9px;border-radius:50%;flex:none}.sf-o small{font-size:11px;color:#94a3b8;font-weight:800}.sf-o .on small{color:#6366f1}" +
    ".sf-go{display:block;width:100%;height:46px;margin-top:16px;border:0;border-radius:16px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;font-weight:800;font-size:14px;cursor:pointer;font-family:inherit}" +
    ".sf-pill{display:inline-flex;align-items:center;gap:7px;height:44px;padding:0 14px;border-radius:16px;border:1.5px solid #e2e8f0;background:#fff;color:#334155;font-weight:800;font-size:13px;cursor:pointer;font-family:inherit;white-space:nowrap;flex:none}.sf-pill svg{width:17px;height:17px;stroke:#4f46e5;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.sf-pill b{display:inline-grid;place-items:center;min-width:18px;height:18px;border-radius:9px;background:#4f46e5;color:#fff;font-size:10.5px}";
  var fs = document.createElement("style"); fs.textContent = fcss; document.head.appendChild(fs);
  var ICON = '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>';
  function pillHtml(active) { return ICON + "<span>Sort &amp; filter</span>" + (active ? "<b>" + active + "</b>" : ""); }
  function openSheet(cfg) {
    var val = Object.assign({}, cfg.value), back = document.createElement("div"); back.className = "sf-back";
    back.innerHTML = '<div class="sf-box"></div>';
    var box = back.firstChild;
    function draw() {   // only the inside is redrawn, so the sheet does not slide in again on every tap
      box.innerHTML = '<div class="sf-h"><b>' + E(cfg.title || "Sort & filter") + '</b><button type="button" data-reset>Reset</button></div>' +
        cfg.sections.map(function (s) {
          return '<div class="sf-s">' + E(s.label) + '</div><div class="sf-o">' + s.options.map(function (o) {
            return '<button type="button" data-k="' + E(s.key) + '" data-v="' + E(o.v) + '" class="' + (String(val[s.key]) === String(o.v) ? "on" : "") + '">' + (o.dot ? '<i style="background:' + o.dot + '"></i>' : "") + E(o.label) + (o.count != null ? " <small>" + o.count + "</small>" : "") + "</button>";
          }).join("") + "</div>";
        }).join("") + '<button type="button" class="sf-go" data-done>Show ' + (cfg.resultText ? cfg.resultText() : "results") + "</button></div>";
    }
    draw();
    back.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-k]");
      if (b) { val[b.dataset.k] = b.dataset.v; cfg.onChange(Object.assign({}, val)); draw(); return; }
      if (e.target.closest("[data-reset]")) { val = Object.assign({}, cfg.defaults || {}); cfg.onChange(Object.assign({}, val)); draw(); return; }
      if (e.target === back || e.target.closest("[data-done]")) back.remove();
    });
    document.body.appendChild(back);
  }
  window.XC = { card: card, tone: tone, daysText: daysText, rs: rs, sheet: openSheet, pill: pillHtml };
})();
