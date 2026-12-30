(() => {
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  async function open() {
    if (!activeMembershipId) return toast("No active membership");
    const url = `/admin/shift-change/${activeMembershipId}`;
    let d;
    try { d = (await api(url)).data; } catch (e) { return toast(e.message); }
    let seat = d.seat, pre = null, run = 0;
    const dlg = document.createElement("dialog");
    dlg.style.cssText = "border:0;border-radius:16px;padding:20px;width:min(640px,94vw);max-height:90vh;overflow:auto;color:#0f172a;background:#fff";
    dlg.innerHTML = `<h2 style="font-size:18px;font-weight:800">Change seat and shift</h2>
      <p style="font-weight:700;margin:12px 0 6px">1. Seat <small>(current #${d.seat}; green: free, grey: taken)</small></p>
      <div data-seats style="display:grid;grid-template-columns:repeat(auto-fill,minmax(44px,1fr));gap:6px;max-height:200px;overflow:auto"></div>
      <p style="font-weight:700;margin:12px 0 6px">2. Shift</p>` + d.shifts.map((s) => `<label style="display:flex;gap:10px;border:1px solid #e2e8f0;border-radius:10px;padding:10px;margin-bottom:6px">
        <input type="checkbox" value="${s.id}" ${s.current ? "checked" : ""}><span style="flex:1"><b>${esc(s.name)}</b><br><small>${esc(s.time)}${s.current ? ", current" : ""}</small></span><b>₹${s.price}/month</b></label>`).join("") +
      `<p style="font-weight:700;margin:12px 0 6px">3. When should the new fee start?</p>
      <select data-when style="width:100%;padding:9px;border:1px solid #cbd5e1;border-radius:10px"><option value="next">From the next billing date (recommended)</option><option value="today">From today (split by days)</option></select>
      <p style="font-size:12px;color:#64748b">The shift and seat change immediately. Old dues stay at the old fee.</p>
      <div data-sum style="background:#f1f5f9;border-radius:10px;padding:12px;margin:12px 0"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end"><button data-x style="padding:9px 14px">Cancel</button>
      <button data-ok disabled style="padding:9px 16px;border-radius:10px;background:#4f46e5;color:#fff;font-weight:700">Confirm change</button></div>`;
    document.body.appendChild(dlg);
    const $ = (s) => dlg.querySelector(s);
    const ids = () => [...dlg.querySelectorAll("input:checked")].map((i) => +i.value);
    const body = (preview) => ({ shiftIds: ids(), seatNumber: seat, effective: $("[data-when]").value, preview, token: pre && pre.token });
    async function refresh() {
      const sel = ids(), mine = ++run;
      $("[data-seats]").innerHTML = d.seats.map((s) => {
        const free = !s.blocked && !s.taken.some((t) => sel.includes(t));
        return `<button data-n="${s.no}" ${free ? "" : "disabled"} style="padding:8px 0;border-radius:8px;border:2px solid ${s.no === seat ? "#4f46e5" : "transparent"};background:${free ? "#dcfce7" : "#e2e8f0"};color:${free ? "#166534" : "#94a3b8"};font-weight:700">${s.no}</button>`;
      }).join("");
      $("[data-ok]").disabled = true;
      try {
        const p = (await api(url, { method: "POST", body: body(true) })).data;
        if (mine !== run) return;
        pre = p;
        $("[data-sum]").innerHTML = `<b>${esc(p.oldShifts)} → ${esc(p.newShifts)}</b><br>Monthly fee: ₹${p.oldFee} → <b>₹${p.newFee}</b> from ${p.from}<br>Due now: ₹${p.dueBefore} → <b>₹${p.dueAfter}</b>${p.credit > 0 ? `<br>Advance credit: ₹${p.credit}` : ""}`;
        $("[data-ok]").disabled = false;
      } catch (e) { if (mine === run) $("[data-sum]").textContent = e.message; }
    }
    dlg.onchange = refresh;
    dlg.onclick = async (e) => {
      const n = e.target.dataset.n;
      if (n) { seat = +n; refresh(); }
      if (e.target.matches("[data-x]")) dlg.close();
      if (e.target.matches("[data-ok]")) {
        e.target.disabled = true;
        try {
          const r = (await api(url, { method: "POST", body: body(false) })).data;
          dlg.close(); toast("Seat and shift updated"); loadDetail();
          if (r.bill && r.bill.title && window.StudentActions) StudentActions.showBill(r.bill, {});
        } catch (err) { $("[data-sum]").textContent = err.message; }
      }
    };
    dlg.onclose = () => dlg.remove();
    dlg.showModal(); refresh();
  }
  window.openShiftChange = open;
})();
