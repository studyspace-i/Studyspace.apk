/* Admin billing panel for one membership (student detail page).
   Shows the BillUI dashboard + a professional "Record a payment" form + leave / correct-date tools.
   Publishes window event "billing:data" so the tiles and the transaction history always match this panel. */
const Billing = (() => {
  const $ = (id) => document.getElementById(id);
  const rs = BillUI.rs, day = BillUI.day;
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const input = "w-full rounded-xl border border-slate-300 bg-white/80 px-3 py-2.5 text-sm focus:border-indigo-500 focus:outline-none";
  let id, data, reload, method = "cash";
  const post = (body) => api(`/admin/billing/${id}`, { method: "POST", body });
  const val = (k) => ($(k) ? $(k).value.trim() : "");
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;

  /* mirrors the server: signed balance first (old pending / advance), then whole months, oldest first */
  function calc(d, amt, disc) {
    const fee = d.monthlyFee, bal = Number(d.balance) || 0;
    let pool = bal + amt + disc;
    const months = [], list = d.cycles.filter((c) => c.state === "due" || c.state === "overdue").concat(d.upcoming || []);
    while (!d.closed && fee > 0 && pool >= fee - 0.01) { months.push(list[months.length] || null); pool -= fee; }
    return { months, old: Math.min(Math.max(0, -bal), amt + disc), advance: Math.max(0, Math.round(pool * 100) / 100), remaining: Math.max(0, Math.round((d.totalDue - amt - disc) * 100) / 100) };
  }

  const range = (c) => `${day(c.from)} – ${day(c.to)}`;
  const line = (l, v, cls) => `<div class="flex justify-between gap-3 py-1 ${cls || ""}"><span>${l}</span><b class="whitespace-nowrap">${v}</b></div>`;

  const dueCycles = (d) => d.cycles.filter((c) => c.state === "due" || c.state === "overdue");
  /* anything in the total that the monthly bills do not explain: + still pending, − already paid */
  const extraDue = (d) => d.totalDue > 0 ? Math.round((d.totalDue - dueCycles(d).reduce((t, c) => t + Number(c.amount), 0)) * 100) / 100 : 0;
  const priceOn = (d, date) => (d.adjustments || []).reduce((p, a) => String(a.effective_from).slice(0, 10) > date ? p - (a.new_price - a.old_price) : p, d.monthlyFee);
  function why(d, c) {
    const a = (d.adjustments || []).filter((x) => String(x.effective_from).slice(0, 10) > c.from).pop();
    if (!a) return "Price " + rs(d.monthlyFee);
    const at = String(a.effective_from).slice(0, 10);
    if (at > c.to) return `Old price ${rs(priceOn(d, c.from))}`;
    const before = new Date(Date.parse(at) - 86400000).toISOString().slice(0, 10);
    return `${rs(priceOn(d, c.from))} till ${day(before)}, ${rs(priceOn(d, at))} from ${day(at)} (day-wise)`;
  }

  function renderPreview() {
    const amt = Number(val("b-amt") || 0), disc = Number(val("b-disc") || 0), ok = amt >= 0 && disc >= 0 && amt + disc > 0;
    $("b-pay").textContent = ok ? `Record ${rs(amt)} payment` : "Enter an amount";
    $("b-pay").disabled = !ok;
    if (!ok) { $("b-prev").innerHTML = "Type an amount to see how it will be used."; return; }
    const p = calc(data, amt, disc);
    const owed = extraDue(data), old = owed > 0 ? Math.min(owed, amt + disc) : 0;
    const amount = (c) => c && (c.state === "due" || c.state === "overdue") ? Number(c.amount) : data.monthlyFee;
    const diff = Math.round((amt + disc - old - p.months.reduce((t, c) => t + amount(c), 0)) * 100) / 100;
    $("b-prev").innerHTML = (old ? line("Old pending", rs(old)) : "")
      + p.months.slice(0, 6).map((c) => line(c ? range(c) : "Later month", rs(amount(c)))).join("")
      + (p.months.length > 6 ? line(`+ ${p.months.length - 6} more months`, "") : "")
      + (diff > 0 ? line(p.remaining ? "Part payment toward next month" : "Kept as advance", rs(diff)) : "")
      + (diff < 0 ? line("Less: already paid / credit used", "− " + rs(-diff)) : "")
      + line("Due after this payment", rs(p.remaining), "border-t border-slate-200 mt-1 " + (p.remaining ? "text-red-600" : ""));
  }

  function quickChips() {
    const d = data, f = d.monthlyFee, out = [];
    if (d.totalDue > 0) out.push([`Due only ${rs(d.totalDue)}`, d.totalDue]);
    if (!d.closed && f > 0) [1, 2, 3].forEach((n) => {
      const v = d.totalDue > 0 ? d.totalDue + n * f : n * f - d.credit;
      if (v > 0) out.push([`${d.totalDue > 0 ? "Due + " : ""}${plural(n, "month")} ${rs(v)}`, v]);
    });
    return out.map(([t, v]) => `<button type="button" data-q="${v}" class="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:border-slate-500">${t}</button>`).join("");
  }

  function priceNote(d) {
    const a = (d.adjustments || []).slice(-1)[0];
    if (!a || d.closed) return "";
    const down = Number(a.new_price) < Number(a.old_price), next = d.totalDue > 0 ? d.totalDue : Math.max(0, d.monthlyFee - d.credit);
    return `<div class="rounded-xl border p-3 text-sm ${down ? "border-emerald-200 bg-emerald-50" : "border-amber-200 bg-amber-50"}">${down ? "📉 Price decreased" : "📈 Price increased"} ${rs(a.old_price)} → ${rs(a.new_price)} from ${day(a.effective_from)}.${dueCycles(d).length ? " Months before this date are charged at the old price." : ""}<br><b>${d.totalDue > 0 ? "Amount due now" : "Next bill on " + day(d.paidUntil)}: only ${rs(next)}</b>. After that ${rs(d.monthlyFee)} per month.</div>`;
  }

  function statement(d) {
    const h = (t) => `<h3 class="mb-1 text-sm font-extrabold text-slate-900">${t}</h3>`;
    const due = dueCycles(d), extra = extraDue(d);
    const rows = due.map((c) => line(`${range(c)}<span class="block text-xs text-slate-400">${c.state === "overdue" ? "Overdue" : "Due"} · ${why(d, c)}</span>`, rs(c.amount), "border-t border-slate-100")).join("")
      + (extra > 0 ? line("Old pending from before", rs(extra)) : "")
      + (extra < 0 ? line("Less: already paid", "− " + rs(-extra)) : "")
      + (!d.totalDue ? line("Nothing to pay right now", "✓") : "");
    let adv = d.totalDue > 0 ? 0 : d.credit, old = Math.max(0, -d.balance);
    const next = (d.upcoming || []).map((c, i) => {
      const used = Math.min(adv, d.monthlyFee); adv -= used;
      const extra = !due.length && i === 0 ? old : 0, v = d.monthlyFee - used + extra;
      return line(`${range(c)}<span class="block text-xs text-slate-400">Bill date ${day(c.from)}${extra ? ` · includes ${rs(extra)} old pending` : ""}${used ? ` · ${rs(used)} from advance` : ""}</span>`, rs(v), "border-t border-slate-100");
    }).join("");
    return `${priceNote(d)}<section>${h("Due now")}${rows}${line("Total due", rs(d.totalDue), "border-t-2 border-slate-300 text-base " + (d.totalDue > 0 ? "text-red-600" : ""))}</section>
      ${d.closed ? "" : `<section>${h("Upcoming bills")}${next}</section>`}
      <p class="text-xs text-slate-500">Each bill is ${rs(d.monthlyFee)} for one month. A payment clears old pending first, then the oldest month. Extra money is kept as advance.</p>`;
  }

  const METHODS = [["cash", "Cash"], ["upi", "UPI"], ["online", "Other online"]];

  function render() {
    const d = data, hasName = typeof studentId !== "undefined";
    const tb = "rounded-lg border border-slate-200 bg-white/70 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-white";
    method = "cash";
    $("billing-panel").innerHTML = `
      <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 class="text-base font-extrabold text-slate-900">Billing statement</h2>
        <div class="flex gap-1.5">${hasName ? `<button type="button" id="b-st" class="${tb}">Send statement</button><button type="button" id="b-par" class="${tb}">To parent</button><button type="button" id="b-cp" class="${tb}">Copy</button>` : ""}</div>
      </div>
      <div class="grid items-start gap-5 text-slate-700 lg:grid-cols-2"><div class="space-y-4">${statement(d)}</div><div>
      <div class="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div class="flex items-center justify-between gap-2 border-b border-slate-200/70 px-4 py-3">
          <div><div class="text-sm font-extrabold text-slate-900">Record a payment</div><div class="text-[11px] text-slate-500">Status changes only after you confirm</div></div>
        </div>
        <div class="space-y-3.5 p-4">
          <div>
            <div class="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Amount received</div>
            <div class="flex items-center overflow-hidden rounded-2xl border border-slate-300 bg-white/90 focus-within:border-indigo-500">
              <span class="px-4 text-2xl font-black text-slate-400">₹</span>
              <input id="b-amt" type="number" min="0" inputmode="decimal" class="w-full border-0 bg-transparent py-2.5 pr-4 text-3xl font-black text-slate-900 outline-none" value="${d.totalDue || (d.closed ? "" : Math.max(0, d.monthlyFee - d.credit)) || ""}" placeholder="0">
            </div>
            <div class="mt-2 flex flex-wrap gap-1.5">${quickChips()}
              <button type="button" id="b-dtog" class="rounded-full px-2 py-1.5 text-xs font-bold text-slate-500 hover:text-indigo-700">+ Discount / waive</button></div>
            <div id="b-dwrap" style="display:none" class="mt-2"><input id="b-disc" type="number" min="0" inputmode="decimal" placeholder="Discount / waived amount (₹)" class="${input}"><input id="b-dnote" maxlength="120" placeholder="Offer / discount reason" class="${input} mt-2"></div>
          </div>
          <div>
            <div class="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-slate-500">Payment method</div>
            <input id="b-method" type="hidden" value="cash">
            <div class="grid grid-cols-3 gap-2">${METHODS.map(([k, t]) => `<button type="button" data-m="${k}" class="b-m rounded-xl border px-2 py-2 text-center text-sm font-bold" style="${k === "cash" ? "border-color:#4f46e5;background:#eef2ff;color:#4338ca" : "border-color:#cbd5e1;background:rgba(255,255,255,.7);color:#475569"}">${t}</button>`).join("")}</div>
            <div id="b-ref-wrap" style="display:none" class="mt-2"><input id="b-ref" maxlength="40" placeholder="UPI / transaction reference (optional)" class="${input}"></div>
          </div>
          <div id="b-prev" class="rounded-xl bg-slate-50 p-3 text-sm"></div>
          <button id="b-pay" type="button" class="w-full rounded-xl bg-indigo-600 py-3 text-base font-extrabold text-white shadow-sm hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300">Record payment</button>
        </div>
      </div>

      ${d.closed ? "" : `
      <details id="b-leave-box" class="mt-3 rounded-2xl border border-slate-200/80 bg-white/55 p-3 text-sm"><summary class="cursor-pointer font-bold text-slate-700">Student is leaving: final settlement</summary>
        <label class="mt-2 block text-xs font-semibold text-gray-600">Last day the seat was used<input id="b-last" type="date" class="${input}"></label>
        <div id="b-quote" class="my-2 rounded-xl bg-slate-900/[.04] p-3 text-sm text-slate-700">Pick the last day to see the calculation.</div>
        <p class="text-xs text-gray-500">The amount and discount above are used for this settlement. Anything unpaid stays recorded as pending. Closing frees the seat and keeps the account.</p>
        <button id="b-leave" type="button" class="mt-2 rounded-xl border border-red-300 bg-white px-4 py-2 text-sm font-bold text-red-600 hover:bg-red-50">Settle and close</button>
      </details>
      <details class="mt-2 rounded-2xl border border-slate-200/80 bg-white/55 p-3 text-sm"><summary class="cursor-pointer font-bold text-slate-700">Correct the paid-until date</summary>
        <div class="mt-2 grid gap-2 md:grid-cols-2"><input id="b-fix" type="date" class="${input}"><input id="b-why" placeholder="Reason (required)" class="${input}"></div>
        <button id="b-adjust" type="button" class="mt-2 rounded-xl bg-slate-800 px-4 py-2 text-sm font-bold text-white">Save date</button>
      </details>`}
      ${d.log.length ? `<details class="mt-3 text-xs text-gray-600"><summary class="cursor-pointer font-bold">Billing record (${d.log.length})</summary>${d.log.map((l) => `<p class="border-t border-gray-100 py-1">${day(l.created_at)} · ${esc(l.note)}</p>`).join("")}</details>` : ""}</div></div>`;

    const money = () => ({ amountPaid: val("b-amt") || 0, discount: val("b-disc") || 0, paymentMethod: val("b-method"), paymentRef: val("b-ref") });
    $("b-amt").oninput = $("b-disc").oninput = renderPreview;
    document.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => { $("b-amt").value = b.dataset.q; renderPreview(); }));
    $("b-dtog").onclick = () => { const w = $("b-dwrap"); w.style.display = w.style.display === "none" ? "block" : "none"; if (w.style.display === "block") $("b-disc").focus(); };
    document.querySelectorAll(".b-m").forEach((b) => (b.onclick = () => {
      method = b.dataset.m; $("b-method").value = method;
      document.querySelectorAll(".b-m").forEach((x) => { const on = x === b; x.style.borderColor = on ? "#4f46e5" : "#cbd5e1"; x.style.background = on ? "#eef2ff" : "rgba(255,255,255,.7)"; x.style.color = on ? "#4338ca" : "#475569"; });
      $("b-ref-wrap").style.display = method === "upi" ? "block" : "none";   // reference box only for UPI
      if (method !== "upi") $("b-ref").value = "";
    }));
    renderPreview();

    const sendRes = (r) => { toast("Saved"); reload(); if (r && r.data && r.data.bill && window.StudentActions) setTimeout(() => StudentActions.showBill(r.data.bill, {}), 250); };
    const send = async (button, body, question, canRetry) => {
      if (question && !confirm(question)) return;
      button.disabled = true;   // stops a double payment on double click
      try { sendRes(await post(body)); }
      catch (e) {
        if (canRetry && /^DUPLICATE/.test(e.message || "")) {
          // same amount + method saved under 2 minutes ago: refuse unless the admin says it really is a second payment
          if (confirm(e.message.replace("DUPLICATE: ", "") + "\n\nThis looks like a double click. Is it really a SECOND payment?")) {
            try { sendRes(await post({ ...body, confirmDuplicate: true })); return; } catch (e2) { toast(e2.message, "error"); }
          } else { toast("Duplicate payment blocked — nothing was recorded", "info"); reload(); return; }
        } else toast(e.message, "error");
        button.disabled = false;
      }
    };
    $("b-pay").onclick = async (e) => {
      const btn = e.currentTarget, m = money();
      btn.disabled = true;
      if (!(await StudentActions.confirmPay(data, val("b-amt") || 0, val("b-disc") || 0, METHODS.find((x) => x[0] === method)[1]))) { btn.disabled = false; return; }
      btn.textContent = "Saving… please wait";
      try {
        const r = await post({ action: "pay", ...m, note: val("b-dnote"), lastLogId: data.lastLogId, confirmRepeat: (data.today || []).length > 0 });
        toast("Payment saved ✔");
        if (r.data && r.data.bill) setTimeout(() => StudentActions.showBill(r.data.bill, { name: data.studentName || "Student" }), 300);
      } catch (err) {
        toast(err.message + " Check the payment history before trying again.", "error");
      }
      reload();   // always show what is really saved
    };

    if (hasName) {
      $("b-st").onclick = () => AppBill.share(studentId, "student");
      $("b-par").onclick = () => AppBill.share(studentId, "parent");
      $("b-cp").onclick = () => AppBill.copy(studentId);
    }
    if (d.closed) return;
    const quote = async () => {
      if (!val("b-last")) return;
      try {
        const { data: q } = await post({ action: "leave", date: val("b-last"), preview: true });
        $("b-quote").innerHTML = `<div class="text-xs text-slate-500">Paid until ${day(q.paidUntil)} · last day ${day(q.lastDay)}</div>`
          + `<div class="mt-1">Extra days: <b>${q.extraDays}</b> × (${rs(q.monthlyFee)} ÷ days in month) = <b>${rs(q.prorata)}</b></div>`
          + (Number(q.balance) ? `<div>${q.balance > 0 ? "Advance held: −" + rs(q.balance) : "Old unpaid: +" + rs(-q.balance)}</div>` : "")
          + `<div class="mt-1 font-extrabold ${q.owed ? "text-red-600" : "text-slate-900"}">${q.refund ? "➜ Center returns " + rs(q.refund) : q.owed ? "➜ Student pays " + rs(q.owed) : "➜ Fully settled"}</div>`;
        $("b-amt").value = q.owed; renderPreview();
      } catch (e) { toast(e.message, "error"); }
    };
    $("b-last").onchange = quote;
    $("b-leave-box").addEventListener("toggle", (ev) => { if (ev.target.open && !val("b-last")) { $("b-last").value = new Date().toLocaleDateString("en-CA"); quote(); } });
    $("b-leave").onclick = (e) => send(e.currentTarget, { action: "leave", date: val("b-last"), ...money() }, `Close this membership?\n${$("b-quote").textContent}`);
    $("b-adjust").onclick = (e) => send(e.currentTarget, { action: "adjust", date: val("b-fix"), note: val("b-why") }, "Change the paid-until date?");
  }

  return {
    async load(membershipId, onChange) {
      id = membershipId; reload = onChange;
      try { data = (await api(`/admin/billing/${id}`)).data; render(); window.dispatchEvent(new CustomEvent("billing:data", { detail: data })); }
      catch (e) {
        $("billing-panel").innerHTML = `<div class="py-6 text-center"><div class="text-sm font-bold text-slate-800">Billing could not be loaded</div><div class="mt-1 text-xs text-slate-500">${esc(e.message || "")}</div><button type="button" id="b-retry" class="mt-3 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white">Try again</button></div>`;
        $("b-retry").onclick = () => Billing.load(membershipId, onChange);
        window.dispatchEvent(new CustomEvent("billing:error", { detail: e }));   // the page still shows the payment list
      }
    },
  };
})();
