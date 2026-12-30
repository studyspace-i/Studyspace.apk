/* Student side billing.
   - Profile page (has #pay-host): the ONE full "Membership & Payments" section (overview + transactions + receipts).
   - Dashboard (no #pay-host): only an actionable alert (overdue / due today / renewal within 7 days) linking to the profile page,
     so the same money data is never shown in two places.
   Needs main.js (api, toast) and bill-ui.js. A student only ever sees their own account. */
(async () => {
  if (!window.BillUI) return;
  const host = document.getElementById("pay-host");
  const rs = BillUI.rs, day = BillUI.day;
  if (host) host.innerHTML = BillUI.skeleton();

  const fail = (msg) => {
    if (!host) return;
    host.innerHTML = `<div class="bl"><div class="bl-empty">${msg}<br><button type="button" id="pay-retry" style="margin-top:8px;border:0;border-radius:10px;background:#2563eb;color:#fff;font-weight:800;padding:7px 16px;cursor:pointer">Try again</button></div></div>`;
    document.getElementById("pay-retry").onclick = () => location.reload();
  };

  let d;
  try { d = (await api("/student/billing")).data; } catch (e) { fail("Could not load your payments right now."); return; }
  if (!d) { fail("No membership has been set up for your account yet."); return; }

  // reminder: overdue, due today, or renewal within 7 days
  let remind = null;
  if (!d.closed) {
    if (d.totalDue > 0 && d.overdueDays > 0) remind = ["#fef2f2", "#b91c1c", `Your membership expired ${d.overdueDays} day(s) ago. Please pay ${rs(d.totalDue)} at your center to renew.`];
    else if (d.totalDue > 0) remind = ["#fef2f2", "#b91c1c", `Your renewal is due today. Please pay ${rs(d.totalDue)} to start the next month.`];
    else if (d.daysToDue != null && d.daysToDue <= 7) remind = ["#f1f5f9", "#334155", `Renewal coming up on ${day(d.nextDue)} (${d.daysToDue === 1 ? "tomorrow" : "in " + d.daysToDue + " days"}). Amount: ${rs(Math.max(0, d.monthlyFee - d.credit))}.`];
  }
  const banner = (link) => remind ? `<div style="background:${remind[0]};color:${remind[1]};border:1px solid ${remind[0] === "#fef2f2" ? "#fecaca" : "#e2e8f0"};border-radius:14px;padding:11px 14px;font-size:13px;font-weight:700;margin-bottom:12px;display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px">${remind[2]}${link ? `<a href="/student/profile.html#sec-payments" style="text-decoration:underline">View payments &amp; receipts →</a>` : ""}</div>` : "";

  // ---- dashboard: alert only ----
  if (!host) {
    const main = document.querySelector("main");
    if (!main || !remind) return;
    BillUI.css();
    const wrap = document.createElement("div"); wrap.innerHTML = banner(true); main.prepend(wrap.firstChild);
    return;
  }

  // ---- profile: full section ----
  const L = BillUI.look(d);
  host.innerHTML = `
    <style>.sm-tab{flex:1;border:0;border-radius:12px;padding:9px 10px;font-size:13px;font-weight:800;background:transparent;color:#64748b;cursor:pointer;font-family:inherit}.sm-tab.on{background:#fff;color:#0f172a;box-shadow:0 1px 4px rgba(15,23,42,.12)}</style>
    <div class="mb-3 flex items-center justify-between gap-2">
      <h2 class="text-base font-extrabold text-gray-900">Membership &amp; Payments</h2>
      <span class="bl-pill bl-${L.k}" style="font-size:12px">${L.chip}</span>
    </div>
    ${banner(false)}
    <div style="display:flex;gap:4px;padding:4px;border-radius:15px;background:#f1f5f9;margin-bottom:12px">
      <button type="button" class="sm-tab on" data-t="o">Overview</button>
      <button type="button" class="sm-tab" data-t="t">Transactions (${(d.payments || []).length})</button>
    </div>
    <div id="sm-o">${BillUI.overview(d)}</div>
    <div id="sm-t" hidden></div>
    <p class="mt-3 text-xs text-gray-500">Payments are confirmed by your center. <a class="underline" href="/student/contact.html">Contact your center</a> for any question about a payment.</p>`;
  let mounted = false;
  host.querySelectorAll(".sm-tab").forEach((b) => b.addEventListener("click", () => {
    host.querySelectorAll(".sm-tab").forEach((x) => x.classList.toggle("on", x === b));
    host.querySelector("#sm-o").hidden = b.dataset.t !== "o";
    host.querySelector("#sm-t").hidden = b.dataset.t !== "t";
    if (b.dataset.t === "t" && !mounted) { mounted = true; BillUI.mountLedger(host.querySelector("#sm-t"), d); }
  }));
  if (location.hash === "#sec-payments") setTimeout(() => host.scrollIntoView({ behavior: "smooth", block: "start" }), 150);
})();
