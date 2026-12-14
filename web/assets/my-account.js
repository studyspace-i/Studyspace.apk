(async () => {
  const main = document.querySelector("main");
  let d;
  try { d = (await api("/student/billing")).data; } catch (e) { return; }
  if (!main || !d) return;
  const rs = (n) => "₹" + Number(n).toLocaleString("en-IN");
  const day = (v) => new Date(v.replace(" ", "T")).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  const red = "border-red-200 bg-red-50 text-red-800", amber = "border-amber-200 bg-amber-50 text-amber-800", green = "border-emerald-200 bg-emerald-50 text-emerald-800";
  const [color, title, text] = d.closed
    ? [d.totalDue ? red : green, d.totalDue ? `Membership closed, ${rs(d.totalDue)} pending` : "Membership closed and settled", ""]
    : d.overdueDays
      ? [red, `Your fee is overdue by ${d.overdueDays} day(s)`, `You have used ${d.overdueDays} extra day(s) since ${day(d.paidUntil)}. Please pay ${rs(d.totalDue)} for ${d.monthsDue} month(s). The oldest month is cleared first. If you are leaving today, the day-wise amount is about ${rs(d.extraAmount)}.`]
      : d.monthsDue
        ? (d.totalDue ? [amber, "Your renewal is due today", `Please pay ${rs(d.totalDue)} to start the next month.`] : [green, "Your account is clear", ""])
        : [green, "Your account is clear", `Next renewal on ${day(d.paidUntil)}: ${rs(Math.max(0, d.monthlyFee - d.credit))}.`];
  const box = document.createElement("section");
  box.className = "mb-6 rounded-xl border p-4 " + color;
  box.innerHTML = `
    <h2 class="text-base font-bold">${title}</h2>
    <p class="mt-1 text-sm">${text}</p>
    <p class="mt-2 text-sm">Monthly fee <b>${rs(d.monthlyFee)}</b> · Due now <b>${rs(d.totalDue)}</b>${d.credit ? ` · Part payment held <b>${rs(d.credit)}</b>` : ""} · <a class="underline" href="/student/contact.html">Contact your center</a></p>
    <details class="mt-2 text-sm"><summary class="cursor-pointer font-medium">See my months and payments</summary>
      <div class="mt-2 max-h-72 overflow-auto rounded-lg bg-white p-3 text-gray-700">
        ${d.cycles.map((c) => `<p class="flex justify-between gap-2 border-b border-gray-100 py-1"><span>${day(c.from)} – ${day(c.to)}</span><span class="capitalize ${c.state === "overdue" ? "text-red-600 font-semibold" : ""}">${c.state}</span></p>`).join("")}
        <p class="mt-3 font-semibold">Payments</p>
        ${d.payments.map((p) => `<p class="flex justify-between gap-2 py-1"><span>${day(p.created_at)} · ${p.receipt_number}</span><b>${rs(p.amount)}</b></p>`).join("") || "<p>No payments yet</p>"}
      </div>
    </details>`;
  main.prepend(box);
})();
