/* Seat hold window (seats page), seat card (student detail) and seat notice (student dashboard). */
(() => {
  const main = document.querySelector("main");
  const btn = 'class="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-bold"';
  const box = (id) => { let el = document.getElementById(id); if (!el) { el = document.createElement("div"); el.id = id; el.className = "my-3 rounded-xl border border-slate-200 bg-white p-4 text-sm"; } return el; };
  const act = async (path, body, after) => {
    try { const r = await api(path, { method: "POST", body }); toast(r.message || "Saved"); after(); }
    catch (e) { toast(e.message, "error"); }
  };

  if (location.pathname.includes("/admin/seats")) {
    const el = box("seat-window"); main.prepend(el);
    const load = async () => {
      const { data } = await api("/admin/seats/hold-settings");
      el.innerHTML = `<b>⏳ Keep a seat booked after the plan ends</b><p class="text-slate-500">${data.days === null ? "Not set: expired students keep their seats." : `After ${data.days} days the seat becomes free. Billing continues until you mark the student as left.`}</p>
        <div class="mt-2 flex gap-2"><input type="number" min="1" max="60" value="${data.days || 10}" class="w-24 rounded-lg border px-3 py-2"><span class="self-center">days</span><button ${btn}>Save</button></div>`;
      el.querySelector("button").onclick = async () => {
        const days = Number(el.querySelector("input").value);
        const r = await api("/admin/seats/hold-settings?days=" + days);
        if (r.data.wouldRelease && !confirm(`${r.data.wouldRelease} expired booking(s) will lose their seat now. Continue?`)) return;
        act("/admin/seats/hold-settings", { days }, () => location.reload());
      };
    };
    load().catch((e) => toast(e.message, "error"));
    return;
  }

  // admin student page
  window.addEventListener("billing:data", (e) => {
    const s = e.detail.seat, el = box("seat-card");
    if (!s || e.detail.closed) return el.remove();
    document.getElementById("dx-glance").before(el);
    const id = activeMembershipId, today = new Date().toLocaleDateString("en-CA");
    if (!s.number) document.getElementById("dc-seat").textContent = "No seat";
    el.innerHTML = (!s.number
      ? `<b class="text-red-600">🪑 No seat booked</b> (seat #${s.last} was released). Collect the payment, then book a seat.`
      : `<b>🪑 Seat #${s.number}</b>${s.expired && s.releaseOn ? ` · becomes free on ${BillUI.day(s.releaseOn)}` : ""}${s.keepUntil && s.keepUntil >= today ? ` · kept until ${BillUI.day(s.keepUntil)}` : ""}`)
      + `<div class="mt-2 flex flex-wrap items-center gap-2"><button data-m ${btn}>${s.number ? "Change seat & shift" : "Book a seat"}</button>
         ${s.number ? `<label class="ml-2">Keep for student until <input type="date" min="${today}" value="${s.keepUntil || ""}" class="rounded-lg border px-2 py-1.5"></label><button data-k ${btn}>Save</button>` : ""}<span data-l class="flex flex-wrap gap-2"></span></div>`;
    const k = el.querySelector("[data-k]");
    if (k) k.onclick = () => act("/admin/seats/keep", { membershipId: id, until: el.querySelector("input").value }, loadDetail);
    el.querySelector("[data-m]").onclick = async () => {
      if (s.number && window.openShiftChange) return window.openShiftChange();
      try {
        const { data } = await api("/admin/seats/options?membershipId=" + id), list = el.querySelector("[data-l]");
        list.innerHTML = data.seats.length
          ? `<span class="w-full text-slate-500">Free for this student's shifts, best first:</span>` + data.seats.map((n, i) => `<button data-n="${n}" ${btn}>#${n}${n === data.last ? " · old seat" : i < 3 ? " ⭐" : ""}</button>`).join("")
          : "No free seat for these shifts.";
        list.querySelectorAll("[data-n]").forEach((b) => (b.onclick = () => confirm(`Book seat #${b.dataset.n}?`) && act("/admin/seats/move", { membershipId: id, seatNumber: Number(b.dataset.n) }, loadDetail)));
      } catch (err) { toast(err.message, "error"); }
    };
  });

  // student dashboard
  if (location.pathname.includes("/student/")) api("/student/billing").then(({ data }) => {
    const s = [data, ...((data && data.memberships) || [])].map((x) => x && x.seat).find(Boolean);
    if (!s || (s.number && !s.expired)) return;
    const el = box("seat-note"); main.prepend(el);
    el.innerHTML = !s.number
      ? "<b class='text-red-600'>🪑 Your seat is no longer booked.</b> Please renew at your center to book a seat and start studying."
      : `<b>⚠️ Your plan has ended.</b> ${s.releaseOn ? `Seat #${s.number} becomes free on ${s.releaseOn}. ` : ""}Please renew, or ask your center to keep your seat.`;
  }).catch(() => {});
})();
