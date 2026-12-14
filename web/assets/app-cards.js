/* Study Space - compact student card (used by the app's Dashboard + Students list).
   Colours follow the website: overdue 1-7 light red, 8-14 red, 15-30 dark red, 30+ maroon; no green for expiry. */
(function () {
  "use strict";
  var E = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (n) { return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN"); };
  var dshort = function (v) { var d = new Date(String(v || "").replace(" ", "T")); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  function tone(d) {
    d = Number(d);
    if (d < -30) return { bar: "#7F0000", bg: "#fdf0f0", pill: "#7F0000", fg: "#fff", name: "Maximum", lvl: 4 };
    if (d < -14) return { bar: "#DC2626", bg: "#fef2f2", pill: "#DC2626", fg: "#fff", name: "Critical", lvl: 3 };
    if (d < -7) return { bar: "#EF4444", bg: "#fef5f5", pill: "#EF4444", fg: "#fff", name: "High", lvl: 2 };
    if (d < 0) return { bar: "#FCA5A5", bg: "#fffafa", pill: "#FCA5A5", fg: "#7F1D1D", name: "Moderate", lvl: 1 };
    if (d <= 3) return { bar: "#fb923c", bg: "#fff8f1", pill: "#fdba74", fg: "#7c2d12", name: "", lvl: 0 };
    if (d <= 7) return { bar: "#fbbf24", bg: "#fffdf2", pill: "#fde68a", fg: "#78350f", name: "", lvl: 0 };
    return { bar: "#e2e8f0", bg: "#fff", pill: "#e2e8f0", fg: "#334155", name: "", lvl: 0 };
  }
  function daysText(d) { d = Number(d); return d < 0 ? "Overdue " + (-d) + " d" : d === 0 ? "Expires today" : d + " d left"; }
  var css = ".xc{position:relative;margin-bottom:12px;padding:13px 13px 12px 17px;border-radius:20px;border:1px solid rgba(15,23,42,.06);box-shadow:inset 5px 0 0 var(--bar),0 10px 22px -16px rgba(30,27,75,.45);animation:xcIn .4s cubic-bezier(.2,.8,.2,1) both;animation-delay:calc(var(--i,0) * 30ms)}@keyframes xcIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}" +
    ".xc-top{display:flex;align-items:center;gap:10px}.xc-id{flex:1;min-width:0}.xc-id b{display:block;font-size:15px;font-weight:800;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.xc-id small{display:block;font-size:11.5px;color:#64748b;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".xc-pill{flex:none;border-radius:999px;padding:4px 10px;font-size:11.5px;font-weight:800;white-space:nowrap}.xc-sev{display:block;text-align:right;font-size:9.5px;font-weight:900;letter-spacing:.08em;text-transform:uppercase;margin-top:2px}" +
    ".xc-money{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-top:10px}.xc-money div{border-radius:13px;background:rgba(255,255,255,.85);border:1px solid rgba(15,23,42,.06);padding:7px 8px;text-align:center}.xc-money i{display:block;font-style:normal;font-size:9.5px;letter-spacing:.07em;text-transform:uppercase;color:#94a3b8;font-weight:800}.xc-money b{display:block;font-size:15px;font-weight:800;color:#0f172a;margin-top:1px}.xc-money .due b{color:#dc2626}.xc-money .due.ok b{color:#059669}" +
    ".xc-note{margin-top:8px;border-radius:12px;background:#fffbeb;color:#92400e;font-size:11.5px;font-weight:600;padding:6px 10px}.xc-row{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:8px;font-size:12px;color:#475569}.xc-row span{white-space:nowrap}" +
    ".xc-act{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}.xc-act button,.xc-act a{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 13px;border-radius:17px;font-size:12.5px;font-weight:800;border:0;cursor:pointer;text-decoration:none;font-family:inherit;transition:transform .15s}.xc-act button:active,.xc-act a:active{transform:scale(.95)}" +
    ".xc-act .renew{background:linear-gradient(135deg,#059669,#10b981);color:#fff}.xc-act .bill{background:#25d366;color:#fff}.xc-act .view{background:#eef2ff;color:#4338ca}.xc-act .left{background:#fff;color:#dc2626;box-shadow:inset 0 0 0 1.5px #fecaca}" +
    ".xc-msg{display:flex;gap:6px;margin-top:8px;align-items:center}.xc-msg select{flex:1;min-width:0;height:34px;border:1px solid #e2e8f0;border-radius:17px;padding:0 10px;font-size:12px;background:#fff;color:#475569}.xc-msg .wa-cell a,.xc-msg .wa-cell span{display:inline-flex!important;align-items:center;gap:5px;height:34px;padding:0 14px!important;border-radius:17px!important;background:#22c55e!important;color:#fff!important;font-size:12.5px!important;font-weight:800!important;text-decoration:none;white-space:nowrap}.xc-msg .wa-cell span{background:#e2e8f0!important;color:#94a3b8!important}" +
    ".xc-grp{margin:14px 2px 8px;padding:8px 12px;border-radius:14px;font-size:11.5px;font-weight:900;letter-spacing:.02em}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  /** o: {mid,sid,name,photoUser,card,seat,shifts,start,expiry,days,fee,paid,due,extraDays,ifLeft,monthsDue,phone,parentPhone,parentName,idx,left,hl} */
  function card(o) {
    var t = o.days == null ? { bar: "#e2e8f0", bg: "#fff", pill: "#e2e8f0", fg: "#334155", name: "" } : tone(o.days), due = Number(o.due) || 0, hasMoney = o.fee != null;
    var av = (typeof avatarHtml === "function" && o.user) ? '<span style="flex:none">' + avatarHtml(o.user, 42) + "</span>" : "";
    var sub = ["Card " + (o.card || "–"), o.seat != null ? "Seat #" + o.seat : "", String(o.shifts || "").replace(/\s*\(.*?\)/g, "")].filter(Boolean).join(" · ");
    var left = (Number(o.extraDays) > 0 && Number(o.ifLeft) > 0) ? " · if he leaves today <b>" + rs(o.ifLeft) + "</b> (" + o.extraDays + " extra day" + (o.extraDays > 1 ? "s" : "") + ")" : "";
    var det = o.days < -7 ? '<div class="xc-note" style="background:#fef2f2;color:#991b1b">⚠️ Overdue <b>' + (-o.days) + " days</b> · unpaid months: <b>" + (o.monthsDue || 0) + "</b>" + left + "</div>" : "";
    var note = (!det && left) ? '<div class="xc-note">' + left.replace(/^ · i/, "I") + "</div>" : "";
    return '<div class="xc" data-mid="' + E(o.mid) + '" data-sid="' + E(o.sid) + '" style="--bar:' + t.bar + ";--i:" + Math.min(o.idx || 0, 12) + ";background:" + t.bg + '">' +
      '<div class="xc-top">' + av + '<div class="xc-id"><b>' + (o.hl || E(o.name)) + "</b><small>" + E(sub) + "</small></div>" +
      (o.days == null ? "" : '<div style="flex:none;text-align:right"><span class="xc-pill" style="background:' + t.pill + ";color:" + t.fg + '">' + daysText(o.days) + "</span>" + (t.name ? '<span class="xc-sev" style="color:' + t.bar + '">' + t.name + "</span>" : "") + "</div>") + "</div>" +
      (hasMoney ? '<div class="xc-money"><div><i>Fee / mo</i><b>' + rs(o.fee) + '</b></div><div><i>Paid</i><b style="color:#059669">' + rs(o.paid) + '</b></div><div class="due ' + (due > 0 ? "" : "ok") + '"><i>Due</i><b>' + (due > 0 ? rs(due) : "Nil") + "</b></div></div>" : "") + note + det +
      '<div class="xc-row"><span>📅 ' + dshort(o.start) + " → <b>" + dshort(o.expiry) + "</b></span><span>📞 " + E(o.phone || "–") + "</span>" + (o.parentPhone ? "<span>👪 " + E(o.parentPhone) + (o.parentName ? " (" + E(o.parentName) + ")" : "") + "</span>" : "") + "</div>" +
      '<div class="xc-act">' + (o.mid ? '<button type="button" class="renew" data-act="renew">🔄 Renew</button>' : "") + '<button type="button" class="bill" data-act="bill">📤 Bill</button><a class="view" href="/admin/student-detail.html?id=' + E(o.sid) + '">View</a>' + (o.left ? "" : '<button type="button" class="left" data-act="left">Left</button>') + "</div>" +
      (o.waHtml ? '<div class="xc-msg"><span class="wa-cell">' + o.waHtml + "</span></div>" : "") + (o.tones ? '<div class="xc-msg"><select class="tone-select" aria-label="Message style">' + o.tones + '</select><span class="wa-cell"></span></div>' : "") + "</div>";
  }
  window.XC = { card: card, tone: tone, daysText: daysText, rs: rs };
})();
