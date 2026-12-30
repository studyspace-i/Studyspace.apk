/* Shifts page — all behaviour. Depends on main.js (api, toast) + dashboard.js (guardRole, renderAdminNav). */
(function () {
  "use strict";
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const COLORS = ["#2563eb", "#7c3aed", "#0891b2", "#16a34a", "#ea580c", "#db2777", "#ca8a04", "#4f46e5"];
  const SEASONS = [["☀️", "Summer"], ["🌧️", "Monsoon"], ["❄️", "Winter"], ["🎓", "Exam season"], ["🎉", "Offer"]];

  let shifts = [], bundles = [], showOff = false;

  // ---------------------------------------------------------------- small helpers
  const mins = (t) => Number(String(t).slice(0, 2)) * 60 + Number(String(t).slice(3, 5));
  function durMin(a, b) { let m = mins(b) - mins(a); if (m <= 0) m += 1440; return m; }
  function durLabel(a, b) { const m = durMin(a, b), h = Math.floor(m / 60), r = m % 60; return r ? `${h}h ${r}m` : `${h}h`; }
  function t12(t) { let h = Number(t.slice(0, 2)); const m = t.slice(3, 5), ap = h >= 12 ? "PM" : "AM"; h = h % 12 || 12; return `${h}:${m} ${ap}`; }
  const code = (e) => (e && e.payload && e.payload.errors && e.payload.errors.code) || "";

  /** Picks an emoji from the words in the name, else from the time of day. */
  function emojiFor(name, start, end) {
    const n = String(name || "").toLowerCase();
    const rules = [[/full\s*day|all\s*day|24/, "🌟"], [/morning|dawn|early|sunrise|subah/, "🌅"], [/after\s*noon|noon|lunch|midday/, "☀️"],
      [/evening|sunset|sham/, "🌇"], [/night|late|midnight|raat/, "🌙"], [/weekend|sunday|saturday/, "🎒"], [/exam|test|boards?/, "📝"], [/women|girls?|ladies/, "🌸"]];
    for (const [re, e] of rules) if (re.test(n)) return e;
    if (!start) return "🕒";
    const h = mins(start) / 60;
    if (h >= 4 && h < 9) return "🌅"; if (h >= 9 && h < 12) return "🌤️"; if (h >= 12 && h < 16) return "☀️"; if (h >= 16 && h < 20) return "🌇";
    return "🌙";
  }
  const planInfo = { single: ["📘", "Single", "info"], combo: ["🔗", "Combo", "vio"], fullday: ["🌟", "Full Day", "ok"] };
  const colorOf = (s) => COLORS[Math.max(0, shifts.findIndex((x) => x._id === s._id)) % COLORS.length];

  // ---------------------------------------------------------------- modal plumbing
  function openModal(html, wide) {
    closeModal();
    const ov = document.createElement("div");
    ov.className = "sx-ov";
    ov.innerHTML = `<div class="sx-modal${wide ? " wide" : ""}" role="dialog" aria-modal="true">${html}</div>`;
    ov.addEventListener("mousedown", (e) => { if (e.target === ov) closeModal(); });
    $("#sx-modal-root").appendChild(ov);
    ov.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeModal));
    return ov.firstElementChild;
  }
  function closeModal() { $("#sx-modal-root").innerHTML = ""; }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });

  function ask(title, bodyHtml, okLabel, danger) {
    return new Promise((resolve) => {
      const m = openModal(`<div class="sx-m-h"><h3>${title}</h3><button class="sx-x" data-close aria-label="Close">✕</button></div>
        <div>${bodyHtml}</div>
        <div class="sx-m-f"><button class="sx-btn" data-close>Cancel</button><button class="sx-btn ${danger ? "sx-btn-danger" : "sx-btn-primary"}" id="ask-ok">${okLabel}</button></div>`);
      let done = false;
      m.querySelector("#ask-ok").addEventListener("click", () => { done = true; closeModal(); resolve(true); });
      const obs = new MutationObserver(() => { if (!document.body.contains(m)) { obs.disconnect(); if (!done) resolve(false); } });
      obs.observe($("#sx-modal-root"), { childList: true });
    });
  }

  // ---------------------------------------------------------------- load + render
  async function load() {
    try {
      const [s, b] = await Promise.all([api("/admin/shifts"), api("/admin/bundles")]);
      shifts = s.data || []; bundles = b.data || [];
    } catch (e) {
      $("#sx-grid").innerHTML = `<div class="sx-empty" style="color:#b91c1c">${esc(e.message)}</div>`;
      return;
    }
    renderAll();
  }
  function renderAll() { renderKpis(); renderTimeline(); renderShifts(); renderBundles(); }

  function renderKpis() {
    const act = shifts.filter((s) => s.isActive);
    const cap = act.reduce((a, s) => a + s.capacity - s.blocked, 0), booked = act.reduce((a, s) => a + s.booked, 0);
    const pct = cap ? Math.round((booked * 100) / cap) : 0;
    const full = act.filter((s) => s.capacity - s.blocked > 0 && s.free === 0).length;
    const rev = shifts.reduce((a, s) => a + s.monthlyRevenue, 0);
    const k = (label, val, sub) => `<div class="sx-kpi"><small>${label}</small><b>${val}</b><span>${sub}</span></div>`;
    $("#sx-kpis").innerHTML =
      k("🕒 Active shifts", act.length, `${shifts.length - act.length} turned off`) +
      k("🪑 Seats filled", `${pct}%`, `${booked} of ${cap} seat-slots`) +
      k("🟢 Vacant slots", Math.max(0, cap - booked), full ? `${full} shift(s) full` : "no shift is full") +
      k("💰 Monthly billing", money(rev), "sum of active student fees") +
      k("📦 Packages", bundles.filter((b) => b.isActive).length, "ready to sell");
    $("#sx-count").textContent = shifts.length;
  }

  function renderTimeline() {
    const box = $("#sx-timeline");
    if (!shifts.length) { box.innerHTML = `<div class="sx-muted">Add a shift to see the timeline.</div>`; return; }
    // every piece (a night shift is 2 pieces) goes on the first lane where it does not overlap another, so nothing hides behind anything
    const pieces = [];
    shifts.forEach((s) => {
      const a = mins(s.startTime), b = mins(s.endTime);
      (b > a ? [[a, b]] : [[a, 1440], [0, b]]).forEach(([x, y]) => pieces.push({ x, y, s }));
    });
    pieces.sort((p, q) => p.x - q.x || p.y - q.y);
    const laneEnd = [];
    pieces.forEach((pc) => {
      let l = laneEnd.findIndex((end) => end <= pc.x);
      if (l < 0) { l = laneEnd.length; laneEnd.push(0); }
      laneEnd[l] = pc.y; pc.lane = l;
    });
    const H = 28, segs = pieces.map(({ x, y, s, lane }) => `<div class="sx-tl-seg${s.isActive ? "" : " off"}${s.overlapsWith.length ? " clash" : ""}" data-sid="${s._id}"
        style="top:${lane * H + 3}px;height:${H - 6}px;bottom:auto;left:${(x / 1440) * 100}%;width:${((y - x) / 1440) * 100}%;background:${colorOf(s)}" title="${esc(s.name)} ${t12(s.startTime)} – ${t12(s.endTime)}">${emojiFor(s.name, s.startTime)} ${esc(s.name)}</div>`);
    let axis = "";
    for (let h = 0; h <= 24; h += 3) {
      const lab = h === 0 || h === 24 ? "12a" : h === 12 ? "12p" : h > 12 ? h - 12 + "p" : h + "a";
      axis += `<span style="left:${(h / 24) * 100}%;${h === 24 ? "transform:translateX(-100%)" : h === 0 ? "transform:none" : ""}">${lab}</span>`;
    }
    box.innerHTML = `<div class="sx-tl-track" style="height:${Math.max(1, laneEnd.length) * H + 2}px">${segs.join("")}</div><div class="sx-tl-axis">${axis}</div>`;
    box.querySelectorAll(".sx-tl-seg").forEach((el) => el.addEventListener("click", () => openSeats(el.dataset.sid)));
  }

  function fillLevel(s) {
    const usable = s.capacity - s.blocked;
    if (usable > 0 && s.free === 0) return ["#ef4444", "FULL", "bad"];
    if (s.percent >= 80) return ["#f59e0b", "Almost full", "warn"];
    if (s.percent >= 40) return ["#2563eb", "Filling", "info"];
    return ["#22c55e", "Plenty of seats", "ok"];
  }

  function renderShifts() {
    const list = shifts.filter((s) => showOff || s.isActive);
    $("#sx-grid").innerHTML = list.length ? list.map(shiftCard).join("") : `<div class="sx-empty">🕒 No shifts yet.<br><br><button class="sx-btn sx-btn-primary" id="empty-add">➕ Add your first shift</button></div>`;
    const ea = $("#empty-add"); if (ea) ea.addEventListener("click", () => shiftForm());
    $("#sx-grid").querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => act(b.dataset.act, b.dataset.id)));
    $("#sx-grid").querySelectorAll(".sx-toggle").forEach((cb) => cb.addEventListener("change", () => toggleActive(cb.dataset.id, cb)));
  }

  function shiftCard(s) {
    const [rc, label, lvl] = fillLevel(s);
    const usable = Math.max(1, s.capacity - s.blocked);
    const bw = (s.booked * 100) / s.capacity, kw = (s.blocked * 100) / s.capacity;
    const sc = s.scheduledChange;
    return `<article class="sx-shift${s.isActive ? "" : " off"}" style="--c:${colorOf(s)}">
      <div class="sx-s-top">
        <div class="sx-emoji">${emojiFor(s.name, s.startTime)}</div>
        <div class="sx-s-title"><h3 title="${esc(s.name)}">${esc(s.name)}</h3><p>⏰ ${t12(s.startTime)} – ${t12(s.endTime)} · ${durLabel(s.startTime, s.endTime)}</p></div>
        <div class="sx-price"><b>${money(s.price)}</b><small>per month</small></div>
        <label class="sx-switch" title="${s.isActive ? "Turn off (stops new admissions)" : "Turn on"}"><input type="checkbox" class="sx-toggle" data-id="${s._id}" ${s.isActive ? "checked" : ""}><span></span></label>
      </div>
      <div class="sx-badges">
        <span class="sx-badge ${lvl}">${label}</span>
        ${s.isActive ? "" : `<span class="sx-badge">Turned off</span>`}
        ${s.overlapsWith.length ? `<span class="sx-badge warn" title="Overlaps with ${esc(s.overlapsWith.join(", "))}">⚠️ Overlaps ${esc(s.overlapsWith.join(", "))}</span>` : ""}
        ${sc ? `<span class="sx-badge vio">⏳ ${money(sc.newPrice)} from ${esc(sc.effectiveFrom)}${sc.season ? " · " + esc(sc.season) : ""}</span>` : ""}
      </div>
      <div class="sx-fill-row">
        <div class="sx-ring" style="--p:${s.percent};--rc:${rc}"><i>${s.percent}%</i></div>
        <div class="sx-meter">
          <div class="sx-meter-top"><span>🪑 ${s.booked} / ${usable} seats booked</span><span>${s.free} vacant</span></div>
          <div class="sx-bar" title="${s.booked} booked, ${s.blocked} blocked, ${s.free} free"><i style="width:${bw}%;background:${rc}"></i><i style="width:${kw}%;background:#94a3b8"></i></div>
          <div class="sx-legend"><span><b style="background:${rc}"></b>Booked</span><span><b style="background:#e2e8f0"></b>Vacant</span>${s.blocked ? `<span><b style="background:#94a3b8"></b>Blocked ${s.blocked}</span>` : ""}</div>
        </div>
      </div>
      <div class="sx-stats">
        <div class="sx-stat"><b>${s.activeStudents}</b><small>Students</small></div>
        <div class="sx-stat"><b>${money(s.monthlyRevenue)}</b><small>Monthly</small></div>
        <div class="sx-stat"><b>${s.capacity}</b><small>Total seats</small></div>
      </div>
      <div class="sx-actions">
        <button class="sx-btn sx-btn-sm sx-btn-primary" data-act="seats" data-id="${s._id}">👁️ Seats</button>
        <button class="sx-btn sx-btn-sm" data-act="students" data-id="${s._id}">👥 Students</button>
        <button class="sx-btn sx-btn-sm" data-act="price" data-id="${s._id}">💰 Price</button>
        <button class="sx-btn sx-btn-sm" data-act="edit" data-id="${s._id}">✏️ Edit</button>
        <button class="sx-btn sx-btn-sm" data-act="move" data-id="${s._id}">🔀 Move</button>
        <button class="sx-btn sx-btn-sm sx-btn-danger" data-act="delete" data-id="${s._id}">🗑️</button>
      </div>
    </article>`;
  }

  function renderBundles() {
    const box = $("#sx-bundles");
    if (!bundles.length) {
      const nAct = shifts.filter((s) => s.isActive).length;
      box.innerHTML = `<div class="sx-empty">📦 No packages yet. A <b>package</b> lets a student take several shifts together at one price (e.g. <b>Full Day</b>).<br><br>
        <button class="sx-btn sx-btn-primary" id="empty-bundle" ${nAct < 2 ? "disabled" : ""}>➕ Create a package</button>${nAct < 2 ? `<div class="sx-muted" style="margin-top:8px">Needs at least 2 active shifts.</div>` : ""}</div>`;
      const eb = $("#empty-bundle"); if (eb) eb.addEventListener("click", () => bundleForm());
      return;
    }
    box.innerHTML = bundles.map((b) => {
      const [em, lab, cls] = planInfo[b.planType] || planInfo.combo;
      return `<article class="sx-shift sx-bundle${b.isActive ? "" : " off"}">
        <div class="sx-s-top"><div class="sx-emoji" style="background:#ede9fe">${em}</div>
          <div class="sx-s-title"><h3 title="${esc(b.name)}">${esc(b.name)}</h3><p>${b.shiftIds.length} shifts · <span class="sx-badge ${cls}" style="padding:1px 7px">${lab}</span></p></div>
          <div class="sx-price"><b>${money(b.price)}</b><small>per month</small></div>
          <label class="sx-switch"><input type="checkbox" class="sx-btoggle" data-id="${b._id}" ${b.isActive ? "checked" : ""}><span></span></label></div>
        <div class="sx-chips">${b.shiftNames.map((n) => `<span class="sx-chip">${esc(n)}</span>`).join("")}</div>
        <div style="font-size:13px">${b.separatePrice > b.price ? `<s style="color:#94a3b8">${money(b.separatePrice)}</s> <span class="sx-save">Saves ${money(b.saving)}/month</span>`
          : b.separatePrice < b.price ? `<span class="sx-badge warn">Costs ${money(-b.saving)} more than buying separately</span>` : `<span class="sx-muted">Same as buying separately</span>`}</div>
        ${b.available || !b.isActive ? "" : `<div class="sx-badge bad">Unavailable — one of its shifts is turned off</div>`}
        <div class="sx-actions"><button class="sx-btn sx-btn-sm" data-bact="edit" data-id="${b._id}">✏️ Edit</button><button class="sx-btn sx-btn-sm sx-btn-danger" data-bact="delete" data-id="${b._id}">🗑️ Delete</button></div>
      </article>`;
    }).join("");
    box.querySelectorAll("[data-bact]").forEach((x) => x.addEventListener("click", () => bundleAct(x.dataset.bact, x.dataset.id)));
    box.querySelectorAll(".sx-btoggle").forEach((cb) => cb.addEventListener("change", async () => {
      try { await api(`/admin/bundles/${cb.dataset.id}`, { method: "PUT", body: { isActive: cb.checked } }); load(); }
      catch (e) { toast(e.message, "error"); cb.checked = !cb.checked; }
    }));
  }

  // ---------------------------------------------------------------- actions
  const find = (id) => shifts.find((s) => s._id === String(id));
  function act(a, id) {
    ({ seats: openSeats, students: openStudents, price: openPrice, edit: (i) => shiftForm(find(i)), move: openMove, delete: doDelete }[a])(id);
  }

  async function toggleActive(id, cb) {
    const s = find(id), want = cb.checked;
    try {
      await api(`/admin/shifts/${id}`, { method: "PUT", body: { isActive: want } });
      toast(want ? "Shift turned on" : "Shift turned off"); load();
    } catch (e) {
      if (code(e) === "HAS_STUDENTS") {
        cb.checked = true;
        const ok = await ask("Turn off this shift?", `<div class="sx-note amber">👥 <b>${e.payload.errors.activeStudents} student(s)</b> are on <b>${esc(s.name)}</b>.<br>Turning it off only stops <b>new admissions</b>. These students keep their seat, shift and billing.</div>`, "Turn off anyway", true);
        if (!ok) return;
        try { await api(`/admin/shifts/${id}`, { method: "PUT", body: { isActive: false, force: true } }); toast("Shift turned off"); } catch (e2) { toast(e2.message, "error"); }
        load();
      } else { toast(e.message, "error"); cb.checked = !want; }
    }
  }

  // ---- create / edit shift
  function shiftForm(s) {
    const edit = !!s;
    const m = openModal(`<div class="sx-m-h"><div><h3 id="sf-title">${edit ? "✏️ Edit shift" : "➕ New shift"}</h3><p>${edit ? "Prices are changed with the 💰 Price button so nobody is re-billed by accident." : "Students pick shifts when they are admitted."}</p></div><button class="sx-x" data-close>✕</button></div>
      <form id="sf" class="sx-f" autocomplete="off">
        <div class="full"><label>Shift name</label><input id="sf-name" required maxlength="100" placeholder="e.g. Morning" value="${edit ? esc(s.name) : ""}"></div>
        <div><label>Start time</label><input type="time" id="sf-start" required value="${edit ? s.startTime : ""}"></div>
        <div><label>End time</label><input type="time" id="sf-end" required value="${edit ? s.endTime : ""}"></div>
        <div class="full"><label>Monthly price (₹)</label><input type="number" min="0" step="1" id="sf-price" ${edit ? "disabled" : "required"} value="${edit ? s.price : ""}"></div>
      </form>
      <div id="sf-prev" class="sx-note blue" style="display:none"></div>
      <div id="sf-warn" class="sx-note amber" style="display:none"></div>
      <div class="sx-m-f"><button class="sx-btn" data-close>Cancel</button><button class="sx-btn sx-btn-primary" id="sf-save">${edit ? "Save changes" : "Add shift"}</button></div>`);
    const upd = () => {
      const n = $("#sf-name", m).value, a = $("#sf-start", m).value, b = $("#sf-end", m).value, p = $("#sf-prev", m), w = $("#sf-warn", m);
      if (a && b) {
        p.style.display = "block";
        p.innerHTML = `${emojiFor(n, a)} <b>${esc(n || "New shift")}</b> · ${t12(a)} – ${t12(b)} · ${durLabel(a, b)}${mins(b) <= mins(a) ? " · ends next day 🌙" : ""}`;
        const clash = shifts.filter((x) => x.isActive && (!edit || x._id !== s._id) && overlap(a, b, x.startTime, x.endTime)).map((x) => x.name);
        w.style.display = clash.length ? "block" : "none";
        w.innerHTML = clash.length ? `⚠️ Overlaps with <b>${esc(clash.join(", "))}</b>. Allowed, but a student taking both would be booked twice at the same time.` : "";
      }
    };
    ["#sf-name", "#sf-start", "#sf-end"].forEach((q) => $(q, m).addEventListener("input", upd)); upd();
    $("#sf-save", m).addEventListener("click", async () => {
      const f = $("#sf", m); if (!f.reportValidity()) return;
      const body = { name: $("#sf-name", m).value.trim(), startTime: $("#sf-start", m).value, endTime: $("#sf-end", m).value };
      if (!edit) body.price = Number($("#sf-price", m).value);
      if (edit && (body.startTime !== s.startTime || body.endTime !== s.endTime) && s.activeStudents > 0) {
        if (!(await ask("Change timing?", `<div class="sx-note amber">👥 <b>${s.activeStudents} student(s)</b> are on this shift. They will follow the new timing from now on.</div>`, "Change timing"))) return;
      }
      const btn = $("#sf-save", m); btn.disabled = true;
      try {
        const r = await api(edit ? `/admin/shifts/${s._id}` : "/admin/shifts", { method: edit ? "PUT" : "POST", body });
        toast(edit ? "Shift updated" : "Shift added"); closeModal(); await load();
        if (r.data && r.data.warnings && r.data.warnings.length) toast(r.data.warnings[0], "info");
      } catch (e) { toast(e.message, "error"); btn.disabled = false; }
    });
  }
  function overlap(a1, b1, a2, b2) {
    const pc = (a, b) => { const x = mins(a), y = mins(b); return y > x ? [[x, y]] : [[x, 1440], [0, y]]; };
    for (const [p, q] of pc(a1, b1)) for (const [r, t] of pc(a2, b2)) if (p < t && r < q) return true;
    return false;
  }

  // ---- vacant seats
  async function openSeats(id) {
    const s = find(id); if (!s) return;
    const m = openModal(`<div class="sx-m-h"><div><h3>${emojiFor(s.name, s.startTime)} ${esc(s.name)} — seats</h3><p>${t12(s.startTime)} – ${t12(s.endTime)} · tap a seat for details</p></div><button class="sx-x" data-close>✕</button></div><div id="sx-seat-body" class="sx-muted">Loading seats…</div>`, true);
    let seats;
    try { seats = (await api(`/admin/seats?shiftId=${encodeURIComponent(id)}`)).data.seats; }
    catch (e) { $("#sx-seat-body", m).innerHTML = `<div class="sx-note red">${esc(e.message)}</div>`; return; }
    let filter = "all", picked = null;
    const draw = () => {
      const cnt = (st) => seats.filter((x) => x.status === st).length;
      const shown = seats.filter((x) => filter === "all" || (filter === "free" && x.status === "free") || (filter === "occupied" && x.status === "occupied"));
      $("#sx-seat-body", m).innerHTML = `
        <div class="sx-seat-sum"><span class="sx-badge ok">🟢 ${cnt("free")} vacant</span><span class="sx-badge bad">🔴 ${cnt("occupied")} booked</span><span class="sx-badge">⚪ ${cnt("blocked")} blocked</span><span class="sx-badge info">${s.percent}% filled</span></div>
        <div class="sx-tabs">${[["all", "All"], ["free", "Vacant only"], ["occupied", "Booked only"]].map(([k, l]) => `<button data-f="${k}" class="${filter === k ? "sel" : ""}">${l}</button>`).join("")}</div>
        <div class="sx-seats">${shown.map((x) => `<button class="sx-seat ${x.status}${picked === x.seatNumber ? " sel" : ""}" data-n="${x.seatNumber}">#${x.seatNumber}<small>${x.status === "free" ? "Vacant" : x.status === "occupied" ? esc(((x.occupants[0] || {}).studentName || "Booked").split(" ")[0]) : "Blocked"}</small></button>`).join("") || `<div class="sx-muted">No seats in this view.</div>`}</div>
        <div id="sx-seat-det"></div>`;
      $("#sx-seat-body", m).querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { filter = b.dataset.f; draw(); }));
      $("#sx-seat-body", m).querySelectorAll(".sx-seat").forEach((b) => b.addEventListener("click", () => { picked = Number(b.dataset.n); draw(); detail(); }));
      if (picked) detail();
    };
    const detail = () => {
      const x = seats.find((q) => q.seatNumber === picked); if (!x) return;
      const o = x.occupants[0];
      $("#sx-seat-det", m).innerHTML = x.status === "free"
        ? `<div class="sx-note green">🟢 <b>Seat #${x.seatNumber}</b> is vacant for ${esc(s.name)}.
            <div style="margin-top:8px"><a class="sx-btn sx-btn-primary sx-btn-sm" style="text-decoration:none" href="/admin/add-student.html?shift=${encodeURIComponent(s._id)}&seat=${x.seatNumber}">➕ Admit a student here</a></div></div>`
        : x.status === "occupied" && o
          ? `<div class="sx-note red">🔴 <b>Seat #${x.seatNumber}</b> — ${esc(o.studentName)}<br>📞 ${esc(o.studentPhone || "-")} · 🪪 ${esc(o.libraryCardNumber || "-")} · paid until ${esc(String(o.expiryDate || "").slice(0, 10))}</div>`
          : `<div class="sx-note blue">⚪ <b>Seat #${x.seatNumber}</b> is blocked${x.shiftBlocks && x.shiftBlocks[0] ? ": " + esc(x.shiftBlocks[0].reason) : x.blockReason ? ": " + esc(x.blockReason) : ""}.</div>`;
    };
    draw();
  }

  // ---- students on a shift
  async function openStudents(id) {
    const s = find(id);
    const m = openModal(`<div class="sx-m-h"><div><h3>👥 ${esc(s.name)} — students</h3><p>Everyone who currently holds this shift</p></div><button class="sx-x" data-close>✕</button></div><div id="stu-body" class="sx-muted">Loading…</div>`, true);
    try {
      const { data } = await api(`/admin/shifts/${id}/students`);
      $("#stu-body", m).innerHTML = data.students.length ? `<div style="overflow:auto"><table class="sx-tbl"><thead><tr><th>Seat</th><th>Student</th><th>Card</th><th>Fee/mo</th><th>Paid until</th><th>Plan</th></tr></thead><tbody>${data.students.map((x) => `<tr>
        <td><b>#${x.seatNumber}</b></td><td>${esc(x.name)}<br><span class="sx-muted">${esc(x.phone || "")}</span></td><td>${esc(x.card || "-")}</td>
        <td>${money(x.price)}${x.nextPrice != null && x.nextPrice !== x.price ? `<br><span class="sx-badge vio">→ ${money(x.nextPrice)} after dues</span>` : ""}</td><td>${esc(x.paidUntil)}</td><td>${x.bundle ? "📦 " + esc(x.bundle) : "Single"}</td></tr>`).join("")}</tbody></table></div>`
        : `<div class="sx-empty" style="box-shadow:none">Nobody is on this shift yet.</div>`;
    } catch (e) { $("#stu-body", m).innerHTML = `<div class="sx-note red">${esc(e.message)}</div>`; }
  }

  // ---- price (safe, seasonal)
  async function openPrice(id) {
    const s = find(id);
    const m = openModal(`<div class="sx-m-h"><div><h3>💰 Change price — ${esc(s.name)}</h3><p>Now ${money(s.price)} per month · ${s.activeStudents} active student(s)</p></div><button class="sx-x" data-close>✕</button></div>
      <div class="sx-f">
        <div class="full"><label>Season / reason tag</label><div class="sx-seasons" id="pr-seasons">${SEASONS.map(([e, n]) => `<button type="button" data-s="${n}">${e} ${n}</button>`).join("")}</div>
          <input id="pr-season" maxlength="40" placeholder="Optional label, e.g. Summer 2027"></div>
        <div><label>New monthly price (₹)</label><input type="number" min="0" step="1" id="pr-price" value="${s.price}"></div>
        <div><label>Starts</label><select id="pr-when"><option value="now">Today (right now)</option><option value="date">On a date…</option></select></div>
        <div class="full" id="pr-date-row" style="display:none"><label>Start date</label><input type="date" id="pr-date"></div>
      </div>
      <div style="margin-top:12px"><span class="sx-lbl">Who pays the new price?</span>
        <label class="sx-radio sel" data-r="new"><input type="radio" name="pr-scope" value="new" checked><div><b>🆕 New admissions only (recommended)</b><span>Students already studying keep the price they joined at. Nobody’s bill changes.</span></div></label>
        <label class="sx-radio" data-r="all"><input type="radio" name="pr-scope" value="all"><div><b>👥 Everyone, from their next billing month</b><span>Months already due stay at the old price. Students are notified. Paid months are never changed.</span></div></label>
      </div>
      <div id="pr-impact" class="sx-note blue"></div>
      <div class="sx-m-f"><button class="sx-btn" data-close>Cancel</button><button class="sx-btn sx-btn-primary" id="pr-save">Save price</button></div>
      <div id="pr-hist"></div>`);
    const upd = () => {
      const p = Number($("#pr-price", m).value), scope = m.querySelector('input[name="pr-scope"]:checked').value, diff = p - s.price;
      m.querySelectorAll(".sx-radio").forEach((r) => r.classList.toggle("sel", r.dataset.r === scope));
      $("#pr-date-row", m).style.display = $("#pr-when", m).value === "date" ? "block" : "none";
      let t = diff === 0 ? "Price is unchanged." : `Price goes ${diff > 0 ? "up ⬆️" : "down ⬇️"} by <b>${money(Math.abs(diff))}</b> (${s.price ? Math.round((Math.abs(diff) * 100) / s.price) : 100}%).`;
      t += scope === "all" ? ` About <b>${s.activeStudents}</b> student(s) will be billed ${diff >= 0 ? "+" : "−"}${money(Math.abs(diff) * s.activeStudents)}/month in total from their next cycle.` : ` <b>${s.activeStudents}</b> current student(s) are not affected.`;
      $("#pr-impact", m).innerHTML = t;
    };
    m.addEventListener("input", upd); m.addEventListener("change", upd); upd();
    $("#pr-seasons", m).querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      $("#pr-season", m).value = b.dataset.s; $("#pr-seasons", m).querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x === b));
    }));
    $("#pr-save", m).addEventListener("click", async () => {
      const price = Number($("#pr-price", m).value), scope = m.querySelector('input[name="pr-scope"]:checked').value;
      const when = $("#pr-when", m).value, date = $("#pr-date", m).value;
      if (!(price >= 0)) return toast("Enter a valid price", "error");
      if (price === s.price) return toast("That is already the current price", "info");
      if (when === "date" && !date) return toast("Choose the start date", "error");
      if (scope === "all" && s.activeStudents > 0 && !(await ask("Apply to all students?", `<div class="sx-note amber">This changes what <b>${s.activeStudents} student(s)</b> pay from their next billing month, and they will get a notification.</div>`, "Yes, apply to all"))) return;
      const btn = $("#pr-save", m); btn.disabled = true;
      try {
        const r = await api(`/admin/shifts/${id}/price`, { method: "POST", body: { price, scope, effectiveFrom: when === "date" ? date : null, season: $("#pr-season", m).value.trim() } });
        toast(r.message); closeModal(); load();
      } catch (e) { toast(e.message, "error"); btn.disabled = false; }
    });
    // history
    try {
      const { data } = await api(`/admin/shifts/${id}/price-history`);
      if (data.length) {
        $("#pr-hist", m).innerHTML = `<h4 style="margin:16px 0 4px;font-size:13px">🕑 Price history</h4><ul class="sx-hist" style="padding:0;margin:0">${data.map((h) => `<li>${h.status === "scheduled" ? "⏳" : "✅"} ${money(h.oldPrice)} → <b>${money(h.newPrice)}</b> · ${esc(h.effectiveFrom)}${h.season ? " · " + esc(h.season) : ""} · ${h.scope === "all" ? "everyone" : "new admissions"}${h.status === "applied" && h.scope === "all" ? ` (${h.affected} students)` : ""}
          ${h.status === "scheduled" ? `<button class="sx-btn sx-btn-sm sx-btn-danger" data-cancel="${h.id}" style="margin-left:6px">Cancel</button>` : ""}</li>`).join("")}</ul>`;
        $("#pr-hist", m).querySelectorAll("[data-cancel]").forEach((b) => b.addEventListener("click", async () => {
          try { await api(`/admin/price-changes/${b.dataset.cancel}`, { method: "DELETE" }); toast("Scheduled change cancelled"); closeModal(); load(); } catch (e) { toast(e.message, "error"); }
        }));
      }
    } catch (e) { /* history is optional */ }
  }

  // ---- delete
  async function doDelete(id) {
    const s = find(id);
    if (s.activeStudents > 0) {
      const m = openModal(`<div class="sx-m-h"><div><h3>🚫 Cannot delete “${esc(s.name)}”</h3></div><button class="sx-x" data-close>✕</button></div>
        <div class="sx-note red">⚠️ This shift cannot be deleted because shifts are already assigned to it — <b>${s.activeStudents} student(s)</b> are on it right now.</div>
        <p style="font-size:13px;margin:12px 0 0">Choose what to do:</p>
        <div class="sx-m-f" style="justify-content:flex-start"><button class="sx-btn sx-btn-primary" id="d-move">🔀 Move them to another shift</button><button class="sx-btn" id="d-off">⏸️ Just stop new admissions</button><button class="sx-btn" data-close>Cancel</button></div>
        <p class="sx-muted" style="margin-top:10px">After everyone is moved (or their membership ends) you can delete the shift.</p>`);
      $("#d-move", m).addEventListener("click", () => openMove(id));
      $("#d-off", m).addEventListener("click", async () => { try { await api(`/admin/shifts/${id}`, { method: "PUT", body: { isActive: false, force: true } }); toast("Shift turned off"); closeModal(); load(); } catch (e) { toast(e.message, "error"); } });
      return;
    }
    if (!(await ask("Delete this shift?", `<p style="margin:0;font-size:14px"><b>${esc(s.name)}</b> (${t12(s.startTime)} – ${t12(s.endTime)})</p><div class="sx-note blue" style="margin-top:8px">Only a shift that was never assigned to any student can be deleted.</div>`, "Delete", true))) return;
    try { const r = await api(`/admin/shifts/${id}`, { method: "DELETE" }); toast(r.message); load(); }
    catch (e) {
      if (code(e) === "HAS_HISTORY" || code(e) === "HAS_STUDENTS") {
        const m = openModal(`<div class="sx-m-h"><div><h3>🚫 Cannot delete “${esc(s.name)}”</h3></div><button class="sx-x" data-close>✕</button></div>
          <div class="sx-note red">⚠️ ${esc(e.message)}</div>
          <div class="sx-m-f"><button class="sx-btn" id="d2-off">⏸️ Turn it off</button><button class="sx-btn sx-btn-primary" data-close>OK</button></div>`);
        $("#d2-off", m).addEventListener("click", async () => { try { await api(`/admin/shifts/${id}`, { method: "PUT", body: { isActive: false, force: true } }); toast("Shift turned off"); closeModal(); load(); } catch (e2) { toast(e2.message, "error"); } });
      } else toast(e.message, "error");
    }
  }

  // ---- move students
  async function openMove(id) {
    const s = find(id);
    const targets = shifts.filter((x) => x.isActive && x._id !== s._id);
    if (!targets.length) { toast("Create or turn on another shift first — there is nowhere to move students to.", "error"); return; }
    if (!s.activeStudents) { toast("Nobody is on this shift, so there is nothing to move.", "info"); return; }
    const m = openModal(`<div class="sx-m-h"><div><h3>🔀 Move students — ${esc(s.name)}</h3><p>${s.activeStudents} student(s). Payments and paid-until dates are not touched.</p></div><button class="sx-x" data-close>✕</button></div>
      <div class="sx-f"><div class="full"><label>Move to shift</label><select id="mv-target">${targets.map((t) => `<option value="${t._id}">${emojiFor(t.name, t.startTime)} ${esc(t.name)} · ${t12(t.startTime)}–${t12(t.endTime)} · ${t.free} vacant · ${money(t.price)}</option>`).join("")}</select></div></div>
      <div style="margin-top:12px"><span class="sx-lbl">Price for moved students</span>
        <label class="sx-radio sel" data-r="keep"><input type="radio" name="mv-price" value="keep" checked><div><b>Keep what they pay now</b><span>Fee does not change.</span></div></label>
        <label class="sx-radio" data-r="target"><input type="radio" name="mv-price" value="target"><div><b>Use the new shift’s current price</b><span>Applies from their next billing month.</span></div></label></div>
      <div class="sx-m-f" style="justify-content:flex-start"><button class="sx-btn" id="mv-prev">🔍 Check who can move</button></div>
      <div id="mv-out"></div>`, true);
    m.addEventListener("change", () => m.querySelectorAll(".sx-radio").forEach((r) => r.classList.toggle("sel", r.querySelector("input").checked)));
    let freeSeats = [], chosen = {};
    const body = (extra) => ({ targetShiftId: $("#mv-target", m).value, priceMode: m.querySelector('input[name="mv-price"]:checked').value, ...extra });
    const render = (data, done) => {
      const rows = data.results.map((r) => `<tr><td>#${r.seatNumber}</td><td>${esc(r.studentName)}</td><td>${r.ok ? (done ? "✅ Moved" : "🟢 Can move") + (r.merged ? " (already had it — merged)" : "") : `🔴 ${esc(r.reason)}`}</td>
        <td>${!r.ok && r.needsSeat && !done ? `<select class="sx-in mv-seat" data-m="${r.membershipId}" style="padding:5px"><option value="">Pick another seat…</option>${freeSeats.map((n) => `<option value="${n}" ${chosen[r.membershipId] == n ? "selected" : ""}>Seat #${n}</option>`).join("")}</select>` : ""}</td></tr>`).join("");
      $("#mv-out", m).innerHTML = `<div class="sx-note ${data.failed ? "amber" : "green"}">${done ? `${data.moved} moved` : `${data.moved} can move now`}${data.failed ? `, ${data.failed} need attention` : ""}.</div>
        <div style="overflow:auto;margin-top:8px"><table class="sx-tbl"><thead><tr><th>Seat</th><th>Student</th><th>Result</th><th>Alternative seat</th></tr></thead><tbody>${rows}</tbody></table></div>
        ${done ? `<div class="sx-m-f"><button class="sx-btn sx-btn-primary" data-close>Done</button></div>` : `<div class="sx-m-f"><button class="sx-btn sx-btn-primary" id="mv-go">✅ Move ${data.moved ? "now" : "(none can move yet)"}</button></div>`}`;
      m.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", closeModal));
      m.querySelectorAll(".mv-seat").forEach((sel) => sel.addEventListener("change", () => {
        if (sel.value) chosen[sel.dataset.m] = Number(sel.value); else delete chosen[sel.dataset.m];
        const extra = Object.keys(chosen).length; $("#mv-go", m).textContent = `✅ Move ${data.moved + extra} student(s)`;
      }));
      const go = $("#mv-go", m);
      if (go) go.addEventListener("click", async () => {
        go.disabled = true;
        const moves = data.results.filter((r) => r.ok || chosen[r.membershipId]).map((r) => ({ membershipId: r.membershipId, ...(chosen[r.membershipId] ? { seatNumber: chosen[r.membershipId] } : {}) }));
        if (!moves.length) { toast("No one can be moved yet. Pick another seat for them first.", "error"); go.disabled = false; return; }
        try { const r = await api(`/admin/shifts/${id}/move-students`, { method: "POST", body: body({ moves }) }); render(r.data, true); toast(r.message); load(); }
        catch (e) { toast(e.message, "error"); go.disabled = false; }
      });
    };
    $("#mv-prev", m).addEventListener("click", async () => {
      const btn = $("#mv-prev", m); btn.disabled = true; chosen = {};
      try {
        const [pv, seats] = await Promise.all([api(`/admin/shifts/${id}/move-students`, { method: "POST", body: body({ dryRun: true }) }), api(`/admin/seats?shiftId=${encodeURIComponent($("#mv-target", m).value)}`)]);
        freeSeats = seats.data.seats.filter((x) => x.status === "free").map((x) => x.seatNumber);
        render(pv.data, false);
      } catch (e) { toast(e.message, "error"); } finally { btn.disabled = false; }
    });
  }

  // ---- bundles
  function bundleAct(a, id) {
    const b = bundles.find((x) => x._id === String(id));
    if (a === "edit") return bundleForm(b);
    ask("Delete this package?", `<p style="margin:0"><b>${esc(b.name)}</b></p><div class="sx-note blue" style="margin-top:8px">Students who already joined through it keep their shifts and price. Only new admissions lose this option.</div>`, "Delete", true).then(async (ok) => {
      if (!ok) return;
      try { await api(`/admin/bundles/${id}`, { method: "DELETE" }); toast("Package deleted"); load(); } catch (e) { toast(e.message, "error"); }
    });
  }
  function bundleForm(b) {
    const act = shifts.filter((s) => s.isActive);
    if (act.length < 2) { toast("You need at least 2 active shifts to make a package.", "error"); return; }
    const edit = !!b, sel = new Set(edit ? b.shiftIds : []);
    const m = openModal(`<div class="sx-m-h"><div><h3>${edit ? "✏️ Edit package" : "📦 New package"}</h3><p>Sell 2 or more shifts together at one monthly price.</p></div><button class="sx-x" data-close>✕</button></div>
      <div class="sx-f"><div class="full"><label>Package name</label><input id="bf-name" maxlength="100" placeholder="e.g. Full Day, Morning + Evening" value="${edit ? esc(b.name) : ""}"></div>
        <div class="full"><label>Shifts in this package <button type="button" class="sx-btn sx-btn-sm" id="bf-all" style="margin-left:6px">🌟 Select all (Full Day)</button></label>
          <div id="bf-list">${act.map((s) => `<label class="sx-radio ${sel.has(s._id) ? "sel" : ""}" style="margin-bottom:6px"><input type="checkbox" value="${s._id}" ${sel.has(s._id) ? "checked" : ""}><div><b>${emojiFor(s.name, s.startTime)} ${esc(s.name)}</b><span>${t12(s.startTime)} – ${t12(s.endTime)} · ${money(s.price)} separately</span></div></label>`).join("")}</div></div>
        <div class="full"><label>Package price per month (₹)</label><input type="number" min="0" step="1" id="bf-price" value="${edit ? b.price : ""}"></div></div>
      <div id="bf-sum" class="sx-note blue"></div>
      <div class="sx-m-f"><button class="sx-btn" data-close>Cancel</button><button class="sx-btn sx-btn-primary" id="bf-save">${edit ? "Save package" : "Create package"}</button></div>`);
    const ids = () => [...m.querySelectorAll('#bf-list input:checked')].map((i) => i.value);
    const upd = () => {
      m.querySelectorAll("#bf-list .sx-radio").forEach((r) => r.classList.toggle("sel", r.querySelector("input").checked));
      const chosen = act.filter((s) => ids().includes(s._id)), sum = chosen.reduce((a, s) => a + s.price, 0), p = Number($("#bf-price", m).value) || 0;
      const type = chosen.length >= act.length ? "fullday" : chosen.length >= 2 ? "combo" : "single";
      const [em, lab] = planInfo[type];
      $("#bf-sum", m).innerHTML = chosen.length < 2 ? "Tick at least 2 shifts." : `${em} <b>${lab}</b> · ${chosen.length} shifts · separately ${money(sum)}${p ? ` · ${p < sum ? `students save <b>${money(sum - p)}</b>/month 🎉` : p > sum ? `<b>${money(p - sum)}</b> more than separately` : "same as separately"}` : ""}`;
    };
    m.addEventListener("input", upd); m.addEventListener("change", upd); upd();
    $("#bf-all", m).addEventListener("click", () => { m.querySelectorAll("#bf-list input").forEach((i) => (i.checked = true)); if (!$("#bf-name", m).value) $("#bf-name", m).value = "Full Day"; upd(); });
    $("#bf-save", m).addEventListener("click", async () => {
      const body = { name: $("#bf-name", m).value.trim(), price: Number($("#bf-price", m).value), shiftIds: ids() };
      if (!body.name) return toast("Give the package a name", "error");
      if (body.shiftIds.length < 2) return toast("Choose at least 2 shifts", "error");
      if (!(body.price >= 0) || $("#bf-price", m).value === "") return toast("Enter the package price", "error");
      const btn = $("#bf-save", m); btn.disabled = true;
      try { await api(edit ? `/admin/bundles/${b._id}` : "/admin/bundles", { method: edit ? "PUT" : "POST", body }); toast(edit ? "Package updated" : "Package created"); closeModal(); load(); }
      catch (e) { toast(e.message, "error"); btn.disabled = false; }
    });
  }

  // ---------------------------------------------------------------- boot
  $("#btn-new-shift").addEventListener("click", () => shiftForm());
  $("#btn-new-bundle").addEventListener("click", () => bundleForm());
  $("#sx-show-off").addEventListener("change", (e) => { showOff = e.target.checked; renderShifts(); });
  $("#sx-date-label").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  (async () => {
    const user = await guardRole(["admin", "staff"]);
    if (!user) return;
    renderAdminNav("/admin/shifts.html", user);
    if (!requirePagePermission(user, "shifts", "Shifts")) return;
    load();
  })();
})();
