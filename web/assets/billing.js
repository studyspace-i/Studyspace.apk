const Billing = (() => {
  const $ = (id) => document.getElementById(id);
  const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const day = (d) => new Date(d.replace(" ", "T")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const input = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm";
  const btn = "rounded-md bg-primary px-3 py-2 text-sm font-medium text-white";
  const tone = { paid: "bg-emerald-50 text-emerald-700", overdue: "bg-red-50 text-red-700", due: "bg-amber-50 text-amber-700", upcoming: "bg-gray-100 text-gray-500" };
  let id, data, reload;
  const post = (body) => api(`/admin/billing/${id}`, { method: "POST", body });
  const val = (k) => $(k).value.trim();

  function covers() {
    let money = Number(val("b-amt") || 0) + Number(val("b-disc") || 0) + data.credit;
    if (data.closed) return `Old pending after this: ${rs(Math.max(0, data.totalDue - money + data.credit))}`;
    const out = [];
    for (const c of data.cycles.filter((c) => c.state !== "paid")) {
      if (money < c.amount) break;
      money -= c.amount; out.push(`${day(c.from)} – ${day(c.to)}`);
    }
    // paying further ahead than the listed cycles
    const extra = data.monthlyFee ? Math.floor(money / data.monthlyFee) : 0;
    money -= extra * data.monthlyFee;
    return `Clears ${out.length + extra} month(s)${out.length ? ": " + out.join(", ") : ""}${extra ? ` + ${extra} more in advance` : ""}. Carried as part payment: ${rs(money)}`;
  }

  function render() {
    const d = data;
    const state = d.closed ? (d.totalDue ? `Closed · ${rs(d.totalDue)} still pending` : "Closed · fully settled")
      : d.overdueDays > 31 ? `Overdue by more than a month (${d.overdueDays} days)` : d.overdueDays ? `Overdue by ${d.overdueDays} days`
      : d.monthsDue ? "Due today" : `Paid up · next renewal ${day(d.paidUntil)}`;
    $("billing-panel").innerHTML = `
      <h3 class="mb-2 text-sm font-semibold text-gray-700">Billing</h3>
      <div class="mb-3 rounded-md px-3 py-2 text-sm font-semibold ${tone[d.totalDue ? (d.overdueDays ? "overdue" : "due") : "paid"]}">${state}</div>
      <div class="mb-3 grid grid-cols-2 gap-2 text-sm md:grid-cols-4">
        ${[["Monthly fee", rs(d.monthlyFee)], ["Total due", rs(d.totalDue)], ["Part payment held", rs(d.credit)], [d.closed ? "Charged until" : "Paid until", day(d.paidUntil) ]]
          .map(([k, v]) => `<div class="rounded-md border border-gray-200 p-2"><div class="text-xs text-gray-500">${k}</div><b>${v}</b></div>`).join("")}
      </div>
      <p class="mb-2 text-xs text-gray-500">Each month runs from the billing date to the day before the next one. Payments clear the oldest unpaid month first.</p>
      <div class="mb-4 max-h-64 overflow-auto"><table class="w-full text-left text-sm"><tbody class="divide-y divide-gray-100">
        ${d.cycles.map((c) => `<tr><td class="py-1.5">${day(c.from)} – ${day(c.to)}</td><td>${c.state === "paid" ? "" : rs(c.amount)}</td><td class="text-right"><span class="rounded-full px-2 py-0.5 text-xs ${tone[c.state]}">${c.state}</span></td></tr>`).join("")}
      </tbody></table></div>
      <div class="grid gap-2 md:grid-cols-3">
        <label class="text-xs text-gray-500">Amount received (₹)<input id="b-amt" type="number" min="0" class="${input}" value="${d.totalDue || (d.closed ? "" : d.monthlyFee)}"></label>
        <label class="text-xs text-gray-500">Discount / waive (₹)<input id="b-disc" type="number" min="0" class="${input}"></label>
        <label class="text-xs text-gray-500">Method<select id="b-method" class="${input}"><option value="cash">Cash</option><option value="online">Online</option></select></label>
      </div>
      <p id="b-covers" class="my-2 rounded-md bg-blue-50 px-3 py-2 text-xs text-blue-800"></p>
      <button id="b-pay" class="${btn}">Record payment</button>
      ${d.closed ? "" : `
      <details class="mt-4 text-sm"><summary class="cursor-pointer font-medium text-gray-700">Student is leaving (final settlement)</summary>
        <label class="mt-2 block text-xs text-gray-500">Last day the seat was used<input id="b-last" type="date" class="${input}"></label>
        <p id="b-quote" class="my-2 text-sm"></p>
        <p class="text-xs text-gray-500">The amount and discount boxes above are used here. Anything unpaid stays recorded as pending. Closing frees the seat and keeps the account. To remove the account, use Delete Student after settling.</p>
        <button id="b-leave" class="mt-2 rounded-md border border-red-300 px-3 py-2 text-sm text-red-600">Settle and close</button>
      </details>
      <details class="mt-3 text-sm"><summary class="cursor-pointer font-medium text-gray-700">Correct the paid-until date</summary>
        <div class="mt-2 grid gap-2 md:grid-cols-2"><input id="b-fix" type="date" class="${input}"><input id="b-why" placeholder="Reason (required)" class="${input}"></div>
        <button id="b-adjust" class="mt-2 ${btn}">Save date</button>
      </details>`}
      ${d.log.length ? `<div class="mt-4 text-xs text-gray-600"><b>Billing record</b>${d.log.map((l) => `<p class="border-t border-gray-100 py-1">${day(l.created_at)} · ${esc(l.note)}</p>`).join("")}</div>` : ""}`;

    const update = () => ($("b-covers").textContent = covers());
    $("b-amt").oninput = $("b-disc").oninput = update; update();
    const money = () => ({ amountPaid: val("b-amt") || 0, discount: val("b-disc") || 0, paymentMethod: val("b-method") });
    const send = async (button, body, question) => {
      if (question && !confirm(question)) return;
      button.disabled = true;   // stops double payment on double click
      try {
        const r = await post(body); toast("Saved"); reload();
        if (r && r.data && r.data.bill && window.StudentActions) setTimeout(() => StudentActions.showBill(r.data.bill, {}), 250);
      }
      catch (e) { toast(e.message, "error"); button.disabled = false; }
    };
    $("b-pay").onclick = (e) => send(e.target, { action: "pay", ...money() }, `Record ${rs(val("b-amt") || 0)} received?`);
    if (d.closed) return;
    $("b-last").onchange = async () => {
      try {
        const { data: q } = await post({ action: "leave", date: val("b-last"), preview: true });
        $("b-quote").textContent = q.refund ? `Center returns ${rs(q.refund)} to the student.` : `Student owes ${rs(q.owed)} (${q.extraDays} days beyond paid-until, charged day-wise).`;
        $("b-amt").value = q.owed; update();
      } catch (e) { toast(e.message, "error"); }
    };
    $("b-leave").onclick = (e) => send(e.target, { action: "leave", date: val("b-last"), ...money() }, `Close this membership? ${$("b-quote").textContent}`);
    $("b-adjust").onclick = (e) => send(e.target, { action: "adjust", date: val("b-fix"), note: val("b-why") }, "Change the paid-until date?");
  }

  return {
    async load(membershipId, onChange) {
      id = membershipId; reload = onChange;
      try { data = (await api(`/admin/billing/${id}`)).data; render(); }
      catch (e) { $("billing-panel").textContent = e.message; }
    },
  };
})();
