/* Study Space - billing statement + money overview + WhatsApp sharing.
   AppBill.share(studentId, "student"|"parent", libraryName)  -> sends the full statement on WhatsApp
   AppBill.panel(hostElement, studentId, libraryName)         -> compact "Money overview" card (student detail page)
   Needs main.js (api, toast) and dashboard.js (waLink). */
(function () {
  "use strict";
  var E = function (v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var rs = function (n) { return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN"); };
  var toD = function (v) { return v instanceof Date ? v : new Date(String(v || "").replace(" ", "T")); };
  var day = function (v) { var d = toD(v); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  var dshort = function (v) { var d = toD(v); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); };
  function today() { var d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function libName(given) {
    if (given) return given;
    try { var u = window.parent && window.parent.AppShell && window.parent.AppShell.user(); if (u && u.libraryName) return u.libraryName; } catch (e) {}
    return "Study Space";
  }

  var libCache = null;
  async function libNameAsync(given) {
    var n = libName(given);
    if (n !== "Study Space" || libCache) return libCache || n;
    try { var u = (await api("/auth/check")).data; if (u && u.libraryName) libCache = u.libraryName; } catch (e) {}
    return libCache || n;
  }

  async function gather(studentId) {
    var d = (await api("/admin/students/" + studentId)).data, am = d.activeMembership, b = null, q = null;
    if (am) {
      b = (await api("/admin/billing/" + am._id)).data;
      if (b && !b.closed) { try { q = (await api("/admin/billing/" + am._id, { method: "POST", body: { action: "leave", date: today(), preview: true } })).data; } catch (e) {} }
    }
    return { d: d, s: d.student, u: d.student.userId, am: am, b: b, q: q, tx: d.transactions || [] };
  }

  function statement(g, lib) {
    var u = g.u, s = g.s, am = g.am, b = g.b, q = g.q, L = [];
    var name = ((u.firstName || "") + " " + (u.lastName || "")).trim();
    var paidTotal = g.tx.reduce(function (t, x) { return t + Number(x.amount || 0); }, 0);
    L.push("*📚 " + lib + " — Fee Statement*", "Date: " + day(new Date()), "");
    L.push("*Student:* " + name, "*Card no.:* " + (s.libraryCardNumber || "–"));
    if (am) {
      L.push("*Seat:* #" + am.seatNumber + " · " + (am.shifts || []).map(function (x) { return x.name; }).join(", "), "*Joined:* " + day(am.startDate), "");
    } else L.push("");
    if (b) {
      L.push("*💰 Account summary*", "Monthly fee: " + rs(b.monthlyFee), "Total paid so far: " + rs(paidTotal));
      L.push("Paid until: " + day(b.paidUntil) + (b.overdueDays ? "  (⚠️ overdue " + b.overdueDays + " days)" : b.closed ? "  (closed)" : ""));
      if (b.credit) L.push("Part-payment / advance held: " + rs(b.credit));
      L.push("*Total due now: " + (b.totalDue > 0 ? rs(b.totalDue) : "Nil ✅") + "*", "");
      var cyc = (b.cycles || []).filter(function (c) { return c.state !== "upcoming"; }).slice(-12);
      if (cyc.length) {
        L.push("*📅 Month-wise*");
        cyc.forEach(function (c) { L.push("• " + dshort(c.from) + " – " + dshort(c.to) + ": " + rs(c.amount) + " — " + (c.state === "paid" ? "✅ Paid" : c.state === "overdue" ? "⚠️ Overdue" : "🕒 Due")); });
        L.push("");
      }
    }
    if (g.tx.length) {
      L.push("*🧾 Payments received*");
      g.tx.slice(0, 12).forEach(function (t) { L.push("• " + day(t.createdAt) + " · " + rs(t.amount) + " · " + (t.paymentMethod || "") + (t.receiptNumber ? " · " + t.receiptNumber : "")); });
      L.push("");
    }
    if (q) {
      L.push("*🧮 If the student leaves today*", "Paid until " + day(q.paidUntil) + " · last day " + day(q.lastDay));
      L.push("Extra days used: " + q.extraDays + " × (" + rs(q.monthlyFee) + " ÷ days in month) = " + rs(q.prorata));
      if (Number(q.balance)) L.push(q.balance > 0 ? "Advance / part-payment held: −" + rs(q.balance) : "Old unpaid amount: +" + rs(-q.balance));
      L.push(q.refund ? "➜ Center returns *" + rs(q.refund) + "* to the student." : q.owed ? "➜ Student pays *" + rs(q.owed) + "*" : "➜ Nothing is owed — fully settled.", "");
    }
    L.push("Please pay at the library or by UPI. Thank you 🙏");
    return L.join("\n");
  }

  async function share(studentId, to, libraryName) {
    try {
      toast("Preparing the statement…");
      var g = await gather(studentId), text = statement(g, await libNameAsync(libraryName));
      var phone = to === "parent" ? g.s.parentPhone : g.u.phone;
      var link = typeof waLink === "function" ? waLink(phone, text) : null;
      if (!link) { toast(to === "parent" ? "No valid parent mobile number saved." : "No valid mobile number for this student.", "error"); return; }
      window.open(link, "_blank");
    } catch (e) { toast(e.message || "Could not prepare the statement", "error"); }
  }
  async function copy(studentId, libraryName) {
    try { var g = await gather(studentId), t = statement(g, await libNameAsync(libraryName)); await navigator.clipboard.writeText(t); toast("Statement copied"); } catch (e) { toast("Could not copy: " + e.message, "error"); }
  }

  var CSS = ".mo{margin-bottom:16px;padding:16px;border-radius:22px;background:#fff;box-shadow:0 14px 30px -22px rgba(30,27,75,.5);border:1px solid rgba(15,23,42,.05);animation:moIn .45s cubic-bezier(.2,.8,.2,1) both}@keyframes moIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}" +
    ".mo h3{display:flex;align-items:center;justify-content:space-between;font-size:15px;font-weight:800;color:#0f172a}.mo h3 span{font-size:11px;font-weight:800;border-radius:999px;padding:4px 10px}" +
    ".mo-g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-top:12px}.mo-g div{border-radius:14px;background:#f8fafc;padding:9px 8px;text-align:center}.mo-g i{display:block;font-style:normal;font-size:9.5px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:#94a3b8}.mo-g b{display:block;margin-top:2px;font-size:15px;font-weight:800;color:#0f172a}" +
    ".mo-calc{margin-top:12px;border-radius:14px;background:#fffbeb;color:#78350f;font-size:12px;line-height:1.55;padding:10px 12px}.mo-tl{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}.mo-tl span{border-radius:10px;padding:5px 9px;font-size:11px;font-weight:700}" +
    ".mo-h{margin-top:12px;font-size:12px;color:#475569}.mo-h div{display:flex;justify-content:space-between;gap:8px;padding:6px 0;border-top:1px solid #f1f5f9}.mo-btn{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}.mo-btn button{height:44px;border-radius:16px;font-size:13.5px;font-weight:800;border:0;cursor:pointer;font-family:inherit;transition:transform .15s}.mo-btn button:active{transform:scale(.96)}";
  async function panel(host, studentId, libraryName) {
    if (!document.getElementById("mo-css")) { var st = document.createElement("style"); st.id = "mo-css"; st.textContent = CSS; document.head.appendChild(st); }
    var el = document.getElementById("mo"); if (!el) { el = document.createElement("div"); el.id = "mo"; el.className = "mo"; host.insertAdjacentElement("afterend", el); }
    try {
      var g = await gather(studentId), b = g.b, q = g.q;
      if (!b) { el.innerHTML = "<h3>💰 Money overview</h3><p style='margin-top:8px;font-size:13px;color:#64748b'>No membership yet.</p>"; return; }
      var paidTotal = g.tx.reduce(function (t, x) { return t + Number(x.amount || 0); }, 0);
      var chip = b.closed ? ["Closed", "#e2e8f0", "#334155"] : b.totalDue > 0 ? [b.overdueDays ? "Overdue " + b.overdueDays + " d" : "Due now", "#fee2e2", "#b91c1c"] : ["Paid up", "#dcfce7", "#166534"];
      var tl = (b.cycles || []).filter(function (c) { return c.state !== "upcoming"; }).slice(-8).map(function (c) {
        var col = c.state === "paid" ? ["#dcfce7", "#166534", "✓"] : c.state === "overdue" ? ["#fee2e2", "#b91c1c", "!"] : ["#fef3c7", "#92400e", "•"];
        return '<span style="background:' + col[0] + ";color:" + col[1] + '">' + col[2] + " " + dshort(c.from) + (c.state === "paid" ? "" : " · " + rs(c.amount)) + "</span>";
      }).join("");
      var calc = q ? "<b>🧮 If the student leaves today</b><br>Paid until " + day(q.paidUntil) + " · last day " + day(q.lastDay) + "<br>Extra days: " + q.extraDays + " × (" + rs(q.monthlyFee) + " ÷ days in month) = " + rs(q.prorata) + (Number(q.balance) ? "<br>" + (q.balance > 0 ? "Advance held: −" + rs(q.balance) : "Old unpaid: +" + rs(-q.balance)) : "") + "<br><b>" + (q.refund ? "➜ Center returns " + rs(q.refund) : q.owed ? "➜ Student pays " + rs(q.owed) : "➜ Fully settled") + "</b>" : "";
      var hist = g.tx.slice(0, 5).map(function (t) { return "<div><span>" + day(t.createdAt) + " · " + E(t.paymentMethod || "") + "</span><b style='color:#059669'>" + rs(t.amount) + "</b></div>"; }).join("");
      el.innerHTML = '<h3>💰 Money overview<span style="background:' + chip[1] + ";color:" + chip[2] + '">' + chip[0] + "</span></h3>" +
        '<div class="mo-g"><div><i>Monthly fee</i><b>' + rs(b.monthlyFee) + '</b></div><div><i>Total paid</i><b style="color:#059669">' + rs(paidTotal) + '</b></div><div><i>Due now</i><b style="color:' + (b.totalDue > 0 ? "#dc2626" : "#059669") + '">' + (b.totalDue > 0 ? rs(b.totalDue) : "Nil") + '</b></div>' +
        "<div><i>Advance held</i><b>" + rs(b.credit) + "</b></div><div><i>Paid until</i><b style='font-size:13px'>" + day(b.paidUntil) + "</b></div><div><i>Unpaid months</i><b>" + (b.monthsDue || 0) + "</b></div></div>" +
        (tl ? '<div class="mo-tl">' + tl + "</div>" : "") + (calc ? '<div class="mo-calc">' + calc + "</div>" : "") +
        (hist ? '<div class="mo-h"><b style="color:#0f172a">Recent payments</b>' + hist + "</div>" : "") +
        '<div class="mo-btn"><button type="button" id="mo-renew" style="background:linear-gradient(135deg,#059669,#10b981);color:#fff">🔄 Renew / receive</button><button type="button" id="mo-wa" style="background:#25d366;color:#fff">📤 Send statement</button><button type="button" id="mo-par" style="background:#eef2ff;color:#4338ca">👪 Send to parent</button><button type="button" id="mo-copy" style="background:#f1f5f9;color:#334155">📋 Copy</button></div>';
      var am = g.am, nm = ((g.u.firstName || "") + " " + (g.u.lastName || "")).trim();
      document.getElementById("mo-renew").onclick = function () { StudentActions.renew({ name: nm, studentId: studentId, membershipId: am._id, onDone: function () { panel(host, studentId, libraryName); if (typeof loadDetail === "function") loadDetail(); } }); };
      document.getElementById("mo-wa").onclick = function () { share(studentId, "student", libraryName); };
      document.getElementById("mo-par").onclick = function () { share(studentId, "parent", libraryName); };
      document.getElementById("mo-copy").onclick = function () { copy(studentId, libraryName); };
    } catch (e) { el.innerHTML = "<h3>💰 Money overview</h3><p style='margin-top:8px;font-size:13px;color:#b91c1c'>" + E(e.message) + "</p>"; }
  }
  window.AppBill = { share: share, copy: copy, panel: panel, statement: statement, gather: gather };
})();
