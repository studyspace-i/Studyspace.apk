/* Study Space - shared billing UI (admin student page + student dashboard).
   BillUI.css()                         -> injects the styles once
   BillUI.overview(d)                   -> status banner + DUE card + 9-field overview + renewal timeline
   BillUI.mountLedger(host, d)          -> transaction history grouped by month, every payment shows the billing months it completed,
                                           with a Receipt button (download image / WhatsApp / SMS to any number)
   BillUI.skeleton(kind)                -> shimmer placeholder while data loads
   `d` is the object returned by GET /api/admin/billing/{id} or GET /api/student/billing.
   No dependencies. Safe to load twice. */
(function () {
  "use strict";
  if (window.BillUI) return;

  var E = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (n) { n = Number(n) || 0; return (n < 0 ? "-" : "") + "₹" + Math.abs(Math.round(n * 100) / 100).toLocaleString("en-IN"); };
  var toD = function (v) { if (v instanceof Date) return v; var s = String(v || "").replace(" ", "T"); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + "T00:00:00") : new Date(s); };
  var day = function (v) { if (!v) return "–"; var d = toD(v); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  var dshort = function (v) { if (!v) return "–"; var d = toD(v); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); };
  var dtime = function (v) { var d = toD(v); return isNaN(d) ? "–" : d.toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }); };
  var month = function (v) { var d = toD(v); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { month: "long", year: "numeric" }); };
  var plural = function (n, w) { return n + " " + w + (n === 1 ? "" : "s"); };

  /* overdue severity colours (same bands as the rest of the app) */
  function severity(days) {
    if (days > 30) return { c1: "#7f0000", c2: "#991b1b", label: "Maximum" };
    if (days > 14) return { c1: "#b91c1c", c2: "#dc2626", label: "Critical" };
    if (days > 7) return { c1: "#dc2626", c2: "#ef4444", label: "High" };
    return { c1: "#ef4444", c2: "#f87171", label: "Moderate" };
  }

  /* the one place that turns billing data into a status look */
  function look(d) {
    if (d.closed) return d.totalDue > 0
      ? { k: "pending", c1: "#475569", c2: "#64748b", icon: "🔒", title: "Closed · " + rs(d.totalDue) + " pending", chip: "Closed" }
      : { k: "closed", c1: "#475569", c2: "#64748b", icon: "🔒", title: "Membership closed · settled", chip: "Closed" };
    if (d.totalDue > 0 && d.overdueDays > 0) { var sv = severity(d.overdueDays); return { k: "overdue", c1: sv.c1, c2: sv.c2, icon: "⚠️", title: "Overdue by " + plural(d.overdueDays, "day"), chip: "Overdue · " + sv.label }; }
    if (d.totalDue > 0) return { k: "pending", c1: "#d97706", c2: "#f59e0b", icon: "⏳", title: "Payment due today", chip: "Pending" };
    return { k: "paid", c1: "#059669", c2: "#10b981", icon: "✅", title: "All paid up", chip: "Paid" };
  }

  var CSS = ".bl{--ink:#0f172a;--mut:#64748b;--line:rgba(148,163,184,.4);--acc:#4f46e5;--red:#dc2626;--redbg:#fef2f2;--redln:#fecaca;font-family:inherit;color:var(--ink)}.bl *{box-sizing:border-box}" +
    ".bl-due{border-radius:18px;padding:16px 18px;background:rgba(255,255,255,.7);border:1px solid var(--line)}.bl-due.is-due{background:var(--redbg);border-color:var(--redln)}" +
    ".bl-dh{display:flex;align-items:flex-start;justify-content:space-between;gap:10px}.bl-due i{display:block;font-style:normal;font-size:10.5px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:var(--mut)}.bl-due.is-due i{color:#b91c1c}" +
    ".bl-due .amt{font-size:36px;font-weight:900;line-height:1.05;margin-top:2px;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.bl-due.is-due .amt{color:var(--red)}.bl-due .sub{margin-top:5px;font-size:13px;line-height:1.5;color:#475569}" +
    ".bl-bar{height:6px;border-radius:99px;background:rgba(100,116,139,.18);overflow:hidden;margin-top:12px}.bl-bar b{display:block;height:100%;border-radius:99px;background:#64748b;transition:width .7s cubic-bezier(.2,.8,.2,1)}.bl-due.is-due .bl-bar{background:rgba(220,38,38,.15)}.bl-due.is-due .bl-bar b{background:var(--red)}" +
    ".bl-bl{display:flex;justify-content:space-between;gap:8px;margin-top:5px;font-size:11.5px;color:var(--mut);font-weight:600}.bl-due.is-due .bl-bl{color:#b91c1c}" +
    ".bl-sum{margin-top:10px;padding-top:9px;border-top:1px dashed var(--redln);font-size:12.5px;font-weight:700;color:#7f1d1d;display:flex;flex-wrap:wrap;gap:3px 14px}" +
    ".bl-pill{display:inline-flex;align-items:center;gap:4px;border-radius:999px;padding:3px 11px;font-size:11.5px;font-weight:800;white-space:nowrap;background:rgba(15,23,42,.07);color:#334155}.bl-overdue,.bl-pending,.bl-failed{background:#fee2e2;color:#b91c1c}" +
    ".bl-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:10px}@media(min-width:640px){.bl-grid{grid-template-columns:repeat(3,minmax(0,1fr))}}" +
    ".bl-f{border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.55);padding:9px 12px;min-width:0}.bl-f i{display:block;font-style:normal;font-size:10px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#94a3b8}.bl-f b{display:block;margin-top:2px;font-size:14px;font-weight:800;overflow-wrap:anywhere;line-height:1.3}.bl-f small{display:block;font-size:11.5px;color:var(--mut);margin-top:1px;line-height:1.35}" +
    ".bl-h{display:flex;align-items:baseline;justify-content:space-between;gap:8px;margin:16px 0 6px;font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#475569}.bl-h small{font-weight:600;color:#94a3b8;font-size:11px;letter-spacing:0;text-transform:none}" +
    ".bl-tl{position:relative;margin:0;padding:0 0 0 20px;list-style:none;max-height:320px;overflow:auto}.bl-tl:before{content:'';position:absolute;left:6px;top:8px;bottom:8px;width:2px;background:rgba(148,163,184,.35)}" +
    ".bl-tl li{position:relative;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:7px 0;font-size:13px}.bl-tl small{display:block;font-size:11.5px;font-weight:500;color:var(--mut);margin-top:1px;line-height:1.35}.bl-tl .rt{display:flex;align-items:center;gap:8px;white-space:nowrap}.bl-tl .rt b{font-size:13.5px;font-variant-numeric:tabular-nums}.bl-tl li:before{content:'';position:absolute;left:-18px;top:50%;width:10px;height:10px;margin-top:-5px;border-radius:50%;background:var(--dc,#64748b);box-shadow:0 0 0 3px rgba(255,255,255,.9)}" +
    ".bl-tl li.pending,.bl-tl li.due,.bl-tl li.overdue{--dc:#dc2626}.bl-tl li.upcoming{--dc:#cbd5e1;opacity:.8}.bl-tl em{font-style:normal;font-weight:700}" +
    ".bl-mh{display:flex;justify-content:space-between;align-items:center;margin:12px 0 5px;font-size:11px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#64748b}.bl-mh b{color:#334155;letter-spacing:0;font-size:12px}.bl-mh:first-child{margin-top:0}" +
    ".bl-tx{display:grid;grid-template-columns:auto 1fr auto;gap:2px 12px;align-items:start;padding:10px 12px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.6);margin-bottom:7px}" +
    ".bl-tx .ic{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;font-size:13px;font-weight:900;background:rgba(15,23,42,.07);color:#334155;margin-top:1px}.bl-tx.pending .ic,.bl-tx.overdue .ic,.bl-tx.failed .ic{background:#fee2e2;color:#b91c1c}" +
    ".bl-tx .a{font-size:15px;font-weight:900;text-align:right;font-variant-numeric:tabular-nums}.bl-tx .r{text-align:right}.bl-tx .m{font-size:11.5px;color:var(--mut);line-height:1.45}.bl-tx .t{font-size:13px;font-weight:800}" +
    ".bl-tx.pending,.bl-tx.overdue{border:1px dashed var(--redln);background:var(--redbg)}.bl-tx.dup{border-style:dashed}" +
    ".bl-mo{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;grid-column:2/-1}.bl-mo span{border-radius:8px;padding:3px 9px;font-size:11.5px;font-weight:700;background:rgba(15,23,42,.06);color:#334155}" +
    ".bl-rc{grid-column:2/-1;justify-self:start;margin-top:5px;border:1px solid var(--line);background:rgba(255,255,255,.9);color:var(--acc);border-radius:10px;padding:4px 12px;font-size:12px;font-weight:800;cursor:pointer;font-family:inherit}.bl-rc:hover{background:#eef2ff}" +
    ".bl-empty{border:1px dashed #cbd5e1;border-radius:14px;padding:18px;text-align:center;font-size:13px;color:#64748b}" +
    ".bl-sk{border-radius:12px;background:linear-gradient(90deg,#eef2f7 25%,#f8fafc 40%,#eef2f7 60%);background-size:300% 100%;animation:blsk 1.3s linear infinite}@keyframes blsk{from{background-position:100% 0}to{background-position:0 0}}" +
    ".bl-ov{position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.5);display:grid;place-items:center;padding:14px;backdrop-filter:blur(4px)}.bl-md{width:100%;max-width:440px;max-height:92vh;overflow:auto;border-radius:22px;background:#fff;box-shadow:0 30px 70px -20px rgba(0,0,0,.5);font-family:inherit;color:#0f172a}" +
    ".bl-md header{display:flex;justify-content:space-between;align-items:center;padding:16px 18px 0;font-size:15px;font-weight:900}.bl-md header button{border:0;background:#f1f5f9;border-radius:10px;width:30px;height:30px;cursor:pointer;font-size:14px}" +
    ".bl-md canvas{display:block;width:calc(100% - 36px);margin:12px 18px 0;border-radius:14px;border:1px solid #e2e8f0}.bl-md .row{padding:12px 18px 0}.bl-md label{display:block;font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#64748b;margin-bottom:5px}" +
    ".bl-md input{width:100%;border:1px solid #cbd5e1;border-radius:12px;padding:11px 12px;font-size:15px;font-family:inherit}.bl-md .btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:12px 18px 18px}.bl-md .btns button{border:0;border-radius:13px;padding:12px 8px;font-size:13.5px;font-weight:800;cursor:pointer;font-family:inherit;color:#fff}.bl-md .btns button:active{transform:scale(.97)}.bl-md .btns button.ghost{background:#fff;color:#334155;box-shadow:inset 0 0 0 1px #cbd5e1}" +
    "@media(max-width:480px){.bl-due .amt{font-size:30px}}";
  function css() {
    if (document.getElementById("bl-css")) return;
    var s = document.createElement("style"); s.id = "bl-css"; s.textContent = CSS; document.head.appendChild(s);
  }

  /* ---------- DUE card: the only coloured element on the page, and only when money is owed ---------- */
  function dueCard(d) {
    var owing = d.totalDue > 0, months = d.monthsDue || 0, fee = d.monthlyFee || 0, cr = d.credit || 0, sub, sum = "", frac = 0, left = "", right = "";
    if (!d.closed) {
      if (d.overdueDays > 0) { frac = 1; left = plural(d.overdueDays, "day") + " overdue"; right = "Expired " + day(d.paidUntil); }
      else if (d.daysToDue != null) { frac = Math.max(0.03, Math.min(1, 1 - d.daysToDue / 30)); left = d.daysToDue === 0 ? "Due today" : plural(d.daysToDue, "day") + " left"; right = "Renews " + day(d.nextDue); }
    }
    if (!d.closed && fee <= 0) {
      sub = "No monthly fee is set for this plan, so no amount can be calculated. Set the shift price first.";
    } else if (d.closed) {
      sub = owing ? "Unpaid amount left after the final settlement." : "Membership closed. Nothing pending.";
    } else if (!owing) {
      sub = d.daysToDue === 0 ? "Next payment is due today."
        : "Next payment of <b>" + rs(Math.max(0, fee - cr)) + "</b> is due on <b>" + day(d.nextDue) + "</b>.";
    } else {
      sub = (d.overdueDays > 0 ? "Membership expired on <b>" + day(d.paidUntil) + "</b>. " : "") + "<b>" + plural(months, "month") + "</b> unpaid. The oldest month is cleared first.";
      sum = "<div class='bl-sum'><span>" + plural(months, "month") + " × " + rs(fee) + " = " + rs(months * fee) + "</span>" + (cr ? "<span>Advance held − " + rs(cr) + "</span>" : "") + "<span>To collect " + rs(d.totalDue) + "</span></div>";
    }
    var chip = owing ? (d.closed ? "Pending" : d.overdueDays > 0 ? "Overdue" : "Due today") : (d.closed ? "Closed" : "All paid ✓");
    return "<div class='bl-due" + (owing ? " is-due" : "") + "'><div class='bl-dh'><div><i>Amount due</i><div class='amt'>" + (owing ? rs(d.totalDue) : "Nil") + "</div></div><span class='bl-pill " + (owing ? "bl-overdue" : "") + "'>" + chip + "</span></div>" +
      "<div class='sub'>" + sub + "</div>" + (d.closed || !left ? "" : "<div class='bl-bar'><b style='width:" + Math.round(frac * 100) + "%'></b></div><div class='bl-bl'><span>" + left + "</span><span>" + right + "</span></div>") + sum + "</div>";
  }

  /* ---------- 9 overview fields ---------- */
  function fields(d) {
    var L = look(d);
    var stateTxt = d.closed ? "Left" : d.state === "expired" ? "Expired" : "Active";
    var stateCls = d.state === "expired" && !d.closed ? "bl-overdue" : "";
    var nextSub = d.closed || d.daysToDue == null ? "" : d.daysToDue < 0 ? plural(-d.daysToDue, "day") + " ago" : d.daysToDue === 0 ? "Today" : "in " + plural(d.daysToDue, "day");
    var F = [
      ["", "Activated on", day(d.startDate), "Billing day: " + (d.nextDue || d.paidUntil ? toD(d.nextDue || d.paidUntil).getDate() : "–") + " of every month"],
      ["", "Current plan", E(d.plan || "Membership"), "Seat #" + (d.seat || "–")],
      ["", d.closed ? "Charged until" : "Next payment due", day(d.closed ? d.paidUntil : d.nextDue), nextSub],
      ["", "Last payment", d.lastPayment ? day(d.lastPayment) : "No payment yet", d.lastPayment ? toD(d.lastPayment).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : ""],
      ["", "Membership expiry", day(d.expiryDate || d.paidUntil), "<span class='bl-pill " + stateCls + "'>" + stateTxt + "</span>"],
      ["", "Renewal status", E(d.renewal || "–"), d.monthsDue ? plural(d.monthsDue, "month") + " waiting for payment" : "No unpaid months"]
    ];
    return "<div class='bl-grid'>" + F.map(function (f) {
      return "<div class='bl-f'><i>" + f[1] + "</i><b>" + f[2] + "</b>" + (f[3] ? "<small>" + f[3] + "</small>" : "") + "</div>";
    }).join("") + "</div>";
  }

  /* ---------- renewal timeline: every month with what was paid for it ---------- */
  function paidByMonth(d) {
    var m = {};
    (d.payments || []).forEach(function (p) {
      if (p.status === "refund" || !p.months) return;
      p.months.forEach(function (mm) { m[mm[0]] = { p: p, n: p.months.length }; });
    });
    return m;
  }
  function timeline(d) {
    var cy = d.cycles || [];
    if (!cy.length) return "";
    var pm = paidByMonth(d), paid = cy.filter(function (c) { return c.state === "paid"; }), rest = cy.filter(function (c) { return c.state !== "paid"; });
    var credit = Number(d.credit) || 0, firstOpen = rest.length ? rest[0].no : null;
    var totalPaid = (d.payments || []).reduce(function (t, p) { return t + (p.status === "refund" ? 0 : p.amount); }, 0);
    var row = function (c) {
      var info = pm[c.no], right, detail;
      if (c.state === "paid") {
        if (info) {
          var p = info.p, via = " · " + day(p.createdAt) + " · " + E(p.methodLabel || (p.method === "cash" ? "Cash" : "Online"));
          detail = info.n === 1 ? "Paid " + rs(p.amount) + via : "Part of the " + rs(p.amount) + " payment covering " + info.n + " months" + via;
          right = (info.n === 1 ? "<b>" + rs(p.amount) + "</b>" : "") + "<span class='bl-pill'>Paid</span>";
        } else {
          detail = "Marked paid by the center · no payment record";
          right = "<span class='bl-pill'>Paid</span>";
        }
      } else if (c.state === "upcoming") {
        detail = rs(c.amount) + " next month";
        right = "<span class='bl-pill'>Upcoming</span>";
      } else {
        var held = c.no === firstOpen ? Math.min(credit, c.amount) : 0;
        detail = held > 0 ? rs(held) + " already paid · " + rs(c.amount - held) + " left to pay" : rs(c.amount) + " to pay";
        right = "<b style='color:#dc2626'>" + rs(c.amount - held) + "</b><span class='bl-pill bl-overdue'>" + (c.state === "overdue" ? "Overdue" : "Due") + "</span>";
      }
      return "<li class='" + c.state + "'><span><em>Month " + c.no + " · " + dshort(c.from) + " – " + day(c.to) + "</em><small>" + detail + "</small></span><span class='rt'>" + right + "</span></li>";
    };
    return "<div class='bl-h'>Renewal timeline<small>Total paid " + rs(totalPaid) + " · each month runs from the billing date to the day before the next</small></div><ul class='bl-tl'>" + paid.concat(rest).map(row).join("") + "</ul>";
  }

  function overview(d) {
    css();
    return "<div class='bl'>" + dueCard(d) + fields(d) + timeline(d) + "</div>";
  }

  /* ---------- transaction history ---------- */
  var METHOD = { cash: "Cash", online: "Online / UPI", upi: "UPI", card: "Card", bank: "Bank transfer", autopay: "Autopay", gateway: "Payment gateway", other: "Online" };
  var monthLabel = function (m) { return "Month " + m[0] + " · " + dshort(m[1]) + " – " + day(m[2]); };
  function methodText(p) { return E(p.methodLabel || METHOD[p.method] || p.method || ""); }
  var store = {};   // payment id -> {p, d}  (for the Receipt buttons)

  function ledger(d) {
    css();
    var items = [];
    // pending / overdue months first — they are the "transactions" still to come
    (d.cycles || []).filter(function (c) { return c.state === "due" || c.state === "overdue"; }).forEach(function (c) {
      items.push({ t: "pending", when: c.from, sort: toD(c.from).getTime() + 9e12, c: c });
    });
    (d.payments || []).forEach(function (p) { items.push({ t: p.status || "success", when: p.createdAt, sort: toD(p.createdAt).getTime(), p: p }); store[p.id] = { p: p, d: d }; });
    (d.events || []).forEach(function (e) { items.push({ t: "dup", when: e.created_at, sort: toD(e.created_at).getTime(), e: e }); });
    items.sort(function (a, b) { return b.sort - a.sort; });
    if (!items.length) return "<div class='bl'><div class='bl-empty'>No transactions yet. Payments will appear here once they are confirmed.</div></div>";

    var out = "<div class='bl'>", groups = {}, order = [];
    items.forEach(function (it) {
      var key = it.t === "pending" ? "Payments waiting" : month(it.when);
      if (!groups[key]) { groups[key] = []; order.push(key); }
      groups[key].push(it);
    });
    order.forEach(function (key) {
      var g = groups[key], sum = g.reduce(function (t, it) { return t + (it.p && it.t !== "failed" ? it.p.amount : 0); }, 0);
      out += "<div class='bl-mh'><span>" + E(key) + "</span>" + (key === "Payments waiting" ? "" : "<b>" + rs(sum) + "</b>") + "</div>";
      g.forEach(function (it) {
        if (it.t === "pending") {
          var c = it.c, od = c.state === "overdue";
          out += "<div class='bl-tx " + (od ? "overdue" : "pending") + "'><div class='ic'>!</div><div><div class='t'>Month " + c.no + " " + (od ? "overdue" : "due") + "</div><div class='m'>" + day(c.from) + " – " + day(c.to) + " · not paid yet</div></div><div class='r'><div class='a' style='color:#dc2626'>" + rs(c.amount) + "</div><span class='bl-pill bl-overdue'>" + (od ? "Overdue" : "Due") + "</span></div></div>";
        } else if (it.t === "dup") {
          out += "<div class='bl-tx dup'><div class='ic'>⊘</div><div><div class='t'>Duplicate payment blocked</div><div class='m'>" + dtime(it.e.created_at) + " · nothing was recorded</div></div><div class='r'><div class='a'>" + rs(it.e.amount) + "</div><span class='bl-pill'>Blocked</span></div></div>";
        } else {
          var p = it.p, ok = it.t === "success", rf = it.t === "refund", chips = "";
          if (ok && p.months && p.months.length) chips = p.months.map(function (m) { return "<span>✓ " + E(monthLabel(m)) + " completed</span>"; }).join("");
          else if (ok && p.clearsOld) chips = "<span>✓ Old balance cleared (price change)</span>";
          else if (ok && p.partial) chips = "<span>◐ Part payment, held toward " + (p.towardsNo ? "Month " + p.towardsNo + " · " : "") + (p.towards ? dshort(p.towards[0]) + " – " + day(p.towards[1]) : "next month") + "</span>";
          out += "<div class='bl-tx " + it.t + "'><div class='ic'>" + (rf ? "↩" : ok ? "✓" : "✕") + "</div><div><div class='t'>" + E(p.plan || "Membership") + "</div>" +
            "<div class='m'>" + dtime(p.createdAt) + " · " + methodText(p) + (p.reference ? " · Ref " + E(p.reference) : "") + "</div>" +
            "<div class='m'>" + E(p.txnId || "") + " · Receipt " + E(p.receipt || "") + "</div></div>" +
            "<div class='r'><div class='a'>" + (rf ? "" : "+") + rs(p.amount) + "</div><span class='bl-pill " + (it.t === "failed" ? "bl-failed" : "") + "'>" + (rf ? "Refund" : ok ? "Successful" : "Failed") + "</span></div>" +
            (chips ? "<div class='bl-mo'>" + chips + "</div>" : "") +
            "<button type='button' class='bl-rc' data-rcpt='" + p.id + "'>Receipt · Download / Share</button></div>";
        }
      });
    });
    return out + "</div>";
  }

  /* ---------- receipt: text (WhatsApp / SMS / copy) + image ---------- */
  function receiptData(p, d) {
    var st = d.student || {}, cy = d.cycles || [];
    var done = cy.filter(function (c) { return c.state === "paid"; }), owing = cy.filter(function (c) { return c.state === "due" || c.state === "overdue"; });
    return { st: st, p: p, done: done, owing: owing };
  }
  function receiptText(p, d, short) {
    var R = receiptData(p, d), st = R.st, L = [], mt = (p.methodLabel || (p.method === "cash" ? "Cash" : "Online")) + (p.reference ? " (Ref " + p.reference + ")" : "");
    var months = p.months && p.months.length ? p.months.map(monthLabel) : [];
    var cur = d.cycles ? d.cycles.filter(function (c) { return c.state === "due" || c.state === "overdue"; }) : [];
    var dueNow = d.totalDue > 0 ? rs(d.totalDue) : "Nil";
    if (short) {
      L.push((st.center || "Study Space") + " - Receipt " + p.receipt);
      L.push(rs(p.amount) + " received via " + mt + " on " + day(p.createdAt) + " (" + (st.name || "") + ", " + (st.card || "") + ").");
      if (months.length) L.push("Completed: " + months.join("; ") + ".");
      else if (p.partial) L.push("Part payment held toward next month.");
      L.push("Due now: " + dueNow + (d.nextDue && !d.closed ? ". Next due: " + day(d.nextDue) : "") + ".");
      return L.join(" ");
    }
    L.push("*📚 " + (st.center || "Study Space") + " — Payment Receipt*", "");
    L.push("Receipt no: *" + p.receipt + "*", "Transaction ID: " + p.txnId, "Date: " + dtime(p.createdAt), "");
    L.push("Student: *" + (st.name || "–") + "*" + (st.card ? " (" + st.card + ")" : ""), "Plan: " + (p.plan || "Membership") + (d.seat ? " · Seat #" + d.seat : ""), "");
    L.push("*Amount paid: " + rs(p.amount) + "*", "Method: " + mt, "Status: " + (p.status === "refund" ? "Refund" : "Successful ✅"), "");
    if (months.length) { L.push("*Months completed with this payment*"); months.forEach(function (m) { L.push("✅ " + m); }); L.push(""); }
    else if (p.partial) { L.push("*Part payment* — held toward " + (p.towardsNo ? "Month " + p.towardsNo : "the next month") + (p.towards ? " (" + dshort(p.towards[0]) + " – " + day(p.towards[1]) + ")" : ""), ""); }
    L.push("*Billing status (as on " + day(new Date()) + ")*");
    R.done.slice(-6).forEach(function (c) { L.push("✅ Month " + c.no + " · " + dshort(c.from) + " – " + day(c.to) + " — Paid"); });
    cur.forEach(function (c) { L.push((c.state === "overdue" ? "❗" : "⏳") + " Month " + c.no + " · " + dshort(c.from) + " – " + day(c.to) + " — DUE " + rs(c.amount)); });
    L.push("", "Total due now: *" + dueNow + "*");
    if (d.nextDue && !d.closed) L.push("Next payment date: *" + day(d.nextDue) + "*");
    if (st.centerPhone) L.push("", "Questions? Call " + st.centerPhone);
    L.push("Thank you!");
    return L.join("\n");
  }

  function receiptCanvas(p, d) {
    var R = receiptData(p, d), st = R.st, W = 720, pad = 36, y = 0, rows = [];
    var months = p.months && p.months.length ? p.months : [];
    var cur = (d.cycles || []).filter(function (c) { return c.state === "due" || c.state === "overdue"; });
    var kv = [["Receipt no", p.receipt], ["Transaction ID", p.txnId], ["Date", dtime(p.createdAt)], ["Student", (st.name || "–") + (st.card ? "  (" + st.card + ")" : "")], ["Plan", (p.plan || "Membership") + (d.seat ? "  ·  Seat #" + d.seat : "")], ["Method", (p.methodLabel || (p.method === "cash" ? "Cash" : "Online")) + (p.reference ? "  ·  Ref " + p.reference : "")]];
    var H = 330 + kv.length * 34 + (months.length || p.partial ? 60 + Math.max(1, months.length) * 32 : 0) + 70 + (R.done.slice(-5).length + cur.length) * 32 + 130;
    var c = document.createElement("canvas"); c.width = W; c.height = H; var x = c.getContext("2d");
    var font = function (w, sz) { x.font = w + " " + sz + "px Arial, Helvetica, sans-serif"; };
    var fit = function (t, max) { t = String(t); while (x.measureText(t).width > max && t.length > 4) t = t.slice(0, -2); return t; };
    x.fillStyle = "#fff"; x.fillRect(0, 0, W, H);
    var g = x.createLinearGradient(0, 0, W, 190); g.addColorStop(0, "#0f172a"); g.addColorStop(1, "#4338ca"); x.fillStyle = g; x.fillRect(0, 0, W, 190);
    x.fillStyle = "#fff"; font("800", 26); x.fillText(fit(st.center || "Study Space", W - 2 * pad), pad, 56);
    font("600", 15); x.globalAlpha = .85; x.fillText("PAYMENT RECEIPT", pad, 82); x.globalAlpha = 1;
    font("900", 54); x.fillText(rs(p.amount), pad, 148);
    var ok = p.status !== "refund", lab = ok ? "✔ SUCCESSFUL" : "REFUND"; font("800", 15);
    var bw = x.measureText(lab).width + 28; x.fillStyle = "rgba(255,255,255,.22)"; x.beginPath(); x.roundRect ? x.roundRect(W - pad - bw, 112, bw, 34, 17) : x.rect(W - pad - bw, 112, bw, 34); x.fill();
    x.fillStyle = "#fff"; x.fillText(lab, W - pad - bw + 14, 135);
    y = 230;
    kv.forEach(function (r) { font("700", 13); x.fillStyle = "#94a3b8"; x.fillText(r[0].toUpperCase(), pad, y); font("700", 18); x.fillStyle = "#0f172a"; x.fillText(fit(r[1], 440), W - pad - Math.min(440, x.measureText(fit(r[1], 440)).width), y); y += 34;
      x.strokeStyle = "#f1f5f9"; x.beginPath(); x.moveTo(pad, y - 20); x.lineTo(W - pad, y - 20); x.stroke(); });
    y += 18;
    if (months.length || p.partial) {
      font("800", 14); x.fillStyle = "#334155"; x.fillText(months.length ? "MONTHS COMPLETED WITH THIS PAYMENT" : "PART PAYMENT", pad, y); y += 14;
      var list = months.length ? months.map(function (m) { return ["#eef2f7", "#334155", "✔  " + monthLabel(m)]; }) : [["#eef2f7", "#334155", "◐  Held toward " + (p.towardsNo ? "Month " + p.towardsNo : "next month") + (p.towards ? " · " + dshort(p.towards[0]) + " – " + day(p.towards[1]) : "")]];
      list.forEach(function (r) { x.fillStyle = r[0]; x.fillRect(pad, y + 6, W - 2 * pad, 28); font("800", 15); x.fillStyle = r[1]; x.fillText(fit(r[2], W - 2 * pad - 20), pad + 12, y + 26); y += 32; });
      y += 34;
    }
    font("800", 14); x.fillStyle = "#475569"; x.fillText("BILLING STATUS  (as on " + day(new Date()) + ")", pad, y); y += 14;
    R.done.slice(-5).forEach(function (m) { x.fillStyle = "#f1f5f9"; x.fillRect(pad, y + 6, W - 2 * pad, 28); font("700", 15); x.fillStyle = "#334155"; x.fillText("✔  Month " + m.no + " · " + dshort(m.from) + " – " + day(m.to), pad + 12, y + 26); font("800", 14); x.fillText("PAID", W - pad - 50, y + 26); y += 32; });
    cur.forEach(function (m) { var od = m.state === "overdue"; x.fillStyle = "#fef2f2"; x.fillRect(pad, y + 6, W - 2 * pad, 28); font("700", 15); x.fillStyle = "#b91c1c"; x.fillText((od ? "!  " : "…  ") + "Month " + m.no + " · " + dshort(m.from) + " – " + day(m.to), pad + 12, y + 26); font("800", 14); var t = "DUE " + rs(m.amount); x.fillText(t, W - pad - 12 - x.measureText(t).width, y + 26); y += 32; });
    y += 48; font("800", 22); x.fillStyle = d.totalDue > 0 ? "#b91c1c" : "#0f172a"; x.fillText(d.totalDue > 0 ? "Total due now: " + rs(d.totalDue) : "All clear — nothing due", pad, y);
    if (d.nextDue && !d.closed) { y += 28; font("600", 15); x.fillStyle = "#64748b"; x.fillText("Next payment date: " + day(d.nextDue), pad, y); }
    y += 40; font("600", 13); x.fillStyle = "#94a3b8"; x.fillText("Thank you!" + (st.centerPhone ? "  ·  Questions? Call " + st.centerPhone : ""), pad, y);
    var out = document.createElement("canvas"); out.width = W; out.height = Math.min(H, y + 28); out.getContext("2d").drawImage(c, 0, 0); return out;
  }

  function digits(v) { var n = String(v || "").replace(/\D/g, ""); if (n.length === 11 && n[0] === "0") n = n.slice(1); return n.length === 10 ? "91" + n : n; }
  function toast(m, k) { try { window.toast ? window.toast(m, k) : alert(m); } catch (e) { alert(m); } }

  function openReceipt(id) {
    var rec = store[id]; if (!rec) return;
    css(); var p = rec.p, d = rec.d, phone = (d.student && d.student.phone) || "";
    var canv = receiptCanvas(p, d), ov = document.createElement("div"); ov.className = "bl-ov";
    ov.innerHTML = "<div class='bl-md' role='dialog' aria-label='Receipt'><header><span>Receipt " + E(p.receipt) + "</span><button type='button' data-x aria-label='Close'>✕</button></header><div data-cv></div>" +
      "<div class='row'><label>Send to this mobile number</label><input data-ph type='tel' inputmode='numeric' placeholder='10-digit mobile number' value='" + E(phone) + "'>" +
      (d.student && d.student.parentPhone ? "<div style='margin-top:6px;font-size:12px;color:#64748b'>Quick pick: <a href='#' data-pick='" + E(phone) + "' style='color:#4338ca;font-weight:700'>Student</a> · <a href='#' data-pick='" + E(d.student.parentPhone) + "' style='color:#4338ca;font-weight:700'>Parent</a></div>" : "") + "</div>" +
      "<div class='btns'><button type='button' data-wa style='background:#16a34a'>WhatsApp</button><button type='button' data-sms style='background:#4f46e5'>SMS</button><button type='button' data-dl class='ghost'>Download image</button><button type='button' data-cp class='ghost'>Copy text</button>" +
      (navigator.canShare ? "<button type='button' data-sh class='ghost' style='grid-column:1/-1'>Share image (any app)</button>" : "") + "</div></div>";
    ov.querySelector("[data-cv]").appendChild(canv);
    var close = function () { ov.remove(); document.removeEventListener("keydown", esc); }, esc = function (e) { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", esc); document.body.appendChild(ov);
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target.closest("[data-x]")) close(); });
    var ph = ov.querySelector("[data-ph]");
    ov.querySelectorAll("[data-pick]").forEach(function (a) { a.onclick = function (e) { e.preventDefault(); ph.value = a.dataset.pick; }; });
    var num = function () { var n = digits(ph.value); if (n.length < 11) { toast("Enter a valid 10-digit mobile number", "error"); ph.focus(); return null; } return n; };
    ov.querySelector("[data-wa]").onclick = function () { var n = num(); if (n) window.open("https://wa.me/" + n + "?text=" + encodeURIComponent(receiptText(p, d)), "_blank", "noopener"); };
    ov.querySelector("[data-sms]").onclick = function () { var n = num(); if (n) window.location.href = "sms:+" + n + "?body=" + encodeURIComponent(receiptText(p, d, true)); };
    var blob = function (cb) { canv.toBlob(cb, "image/png"); };
    ov.querySelector("[data-dl]").onclick = function () { blob(function (b) { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "Receipt-" + p.receipt + ".png"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); }); };
    ov.querySelector("[data-cp]").onclick = function () { (navigator.clipboard ? navigator.clipboard.writeText(receiptText(p, d)) : Promise.reject()).then(function () { toast("Receipt text copied"); }, function () { toast("Could not copy", "error"); }); };
    var sh = ov.querySelector("[data-sh]");
    if (sh) sh.onclick = function () { blob(function (b) { var f = new File([b], "Receipt-" + p.receipt + ".png", { type: "image/png" }); if (navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: receiptText(p, d, true) }).catch(function () {}); else toast("Sharing images is not supported here — use Download", "error"); }); };
  }

  function mountLedger(host, d) {
    if (!host) return;
    host.innerHTML = ledger(d);
    host.onclick = function (e) { var b = e.target.closest("[data-rcpt]"); if (b) openReceipt(b.dataset.rcpt); };
  }

  /* ---------- skeleton placeholders ---------- */
  function skeleton(kind) {
    css();
    var b = function (h, w) { return "<div class='bl-sk' style='height:" + h + "px;" + (w ? "width:" + w + ";" : "") + "'></div>"; };
    if (kind === "ledger") return "<div class='bl' style='display:grid;gap:8px'>" + b(70) + b(70) + b(70) + "</div>";
    return "<div class='bl' style='display:grid;gap:10px'>" + b(36, "45%") + b(120, "100%") + "<div style='display:grid;grid-template-columns:repeat(3,1fr);gap:8px'>" + b(62) + b(62) + b(62) + b(62) + b(62) + b(62) + "</div>" + b(90) + "</div>";
  }

  window.BillUI = { css: css, overview: overview, ledger: ledger, mountLedger: mountLedger, openReceipt: openReceipt, receiptImage: receiptCanvas, receiptText: receiptText, skeleton: skeleton, look: look, rs: rs, day: day };
})();
