/* Small helpers for the admin dashboard / students toolbars. */
window.DX = (function () {
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  /** One-choice chip group that writes its value into a hidden <input>. */
  function chips(box, hidden, options, onChange) {
    box.innerHTML = options.map(([v, label, icon]) =>
      `<button type="button" class="dx-chip" data-v="${esc(v)}" aria-pressed="${hidden.value === v}">${icon ? `<span class="ci" aria-hidden="true">${icon}</span>` : ""}${esc(label)}</button>`).join("");
    const sync = () => box.querySelectorAll(".dx-chip").forEach((b) => {
      const on = b.dataset.v === hidden.value;
      b.setAttribute("aria-pressed", String(on));
      if (on && box.scrollWidth > box.clientWidth) b.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
    });
    box.addEventListener("click", (e) => {
      const b = e.target.closest(".dx-chip"); if (!b || b.dataset.v === hidden.value) return;
      hidden.value = b.dataset.v; sync(); if (onChange) onChange(hidden.value);
    });
    return sync;
  }

  /** Search box: clear button, "/" shortcut, Esc to clear. */
  function search(input, onChange) {
    const wrap = input.closest(".dx-search"), clr = wrap.querySelector(".clr");
    const upd = () => wrap.classList.toggle("has", !!input.value);
    input.addEventListener("input", upd);
    clr.addEventListener("click", () => { input.value = ""; upd(); input.focus(); if (onChange) onChange(); });
    input.addEventListener("keydown", (e) => { if (e.key === "Escape" && input.value) { input.value = ""; upd(); if (onChange) onChange(); } });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const t = e.target; if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
      e.preventDefault(); input.focus();
    });
    upd();
  }

  /** Animated donut + segmented bar for seat occupancy. */
  function setRing(ring, pct) {
    const pg = ring.querySelector(".pg"), C = 2 * Math.PI * 42;
    const colour = pct >= 90 ? "#ef4444" : pct >= 70 ? "#f59e0b" : "#10b981";
    ring.style.setProperty("--rc", colour);
    requestAnimationFrame(() => requestAnimationFrame(() => pg.style.strokeDasharray = `${(C * Math.min(pct, 100)) / 100} ${C}`));
    return pct >= 90 ? ["hot", "Almost full"] : pct >= 70 ? ["warn", "Filling up"] : ["", "Seats available"];
  }


  /* ---------- student rows (shared by dashboard, students page, home) ---------- */
  const rs = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
  const dshort = (v) => { if (!v) return "–"; const d = new Date(String(v).replace(" ", "T")); return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  /** colour + label for a signed daysLeft */
  function tone(d, o) {
    o = o || {};
    if (o.left) return { c: "#64748b", t: "Left", k: "off" };
    if (o.blocked) return { c: "#6b7280", t: "Blocked", k: "off" };
    if (d === null || d === undefined || isNaN(d)) return { c: "#94a3b8", t: "No plan", k: "off" };
    d = Number(d);
    if (d < -30) return { c: "#991b1b", t: -d + "d overdue", k: "bad" };
    if (d < -14) return { c: "#dc2626", t: -d + "d overdue", k: "bad" };
    if (d < -7) return { c: "#ef4444", t: -d + "d overdue", k: "bad" };
    if (d < 0) return { c: "#f97316", t: -d + "d overdue", k: "bad" };
    if (d === 0) return { c: "#f97316", t: "Ends today", k: "warn" };
    if (d <= 3) return { c: "#f59e0b", t: d + "d left", k: "warn" };
    if (d <= 7) return { c: "#eab308", t: d + "d left", k: "warn" };
    return { c: "#10b981", t: d + "d left", k: "ok" };
  }
  /** o: {id,user,card,phone,seat,shifts[],expiry,days,due,paid,left,blocked,actions(html),href} */
  function studentRow(o) {
    const t = tone(o.days, o), pct = o.left || o.blocked || o.days == null ? 0 : o.days < 0 ? 100 : Math.max(6, Math.min(100, (o.days / 30) * 100));
    const av = typeof avatarHtml === "function" ? avatarHtml(o.user, 42) : "";
    const full = esc(`${o.user.firstName || ""} ${o.user.lastName || ""}`.trim());
    const hasPlan = o.seat !== undefined && o.seat !== null && o.seat !== "";
    const fee = !hasPlan ? `<b class="mu">–</b>` : Number(o.due) > 0 ? `<b class="dueb">${rs(o.due)}<em>due</em></b>` : `<b class="okb">✓ Paid up</b>`;
    const feeSub = o.full && hasPlan && o.fee ? `<small>${rs(o.fee)}/month</small>` : "";
    return `<div class="dx-st${o.full ? " full" : ""}" role="link" tabindex="0" data-href="${esc(o.href)}" ${o.mid ? `data-mid="${esc(o.mid)}"` : ""} style="--t:${t.c}" aria-label="Open profile of ${full}">
      <div class="c-id"><span class="av">${av}</span><span class="nm"><b>${full}</b><small>${o.full && o.card ? "#" + esc(o.card) + " · " : ""}${esc(o.phone || "")}</small>${o.full && o.more ? `<small class="mo">${esc(o.more)}</small>` : ""}</span></div>
      <div class="c-seat"><i>Seat</i><b>${hasPlan ? "#" + esc(o.seat) : "–"}</b>${o.full ? `<small>${esc((o.shifts || []).join(", "))}</small>` : ""}</div>
      ${o.full ? `<div class="c-join"><i>Joined</i><b>${dshort(o.joined)}</b><small>${o.paid != null ? "Paid " + rs(o.paid) : ""}</small></div>` : ""}
      <div class="c-time"><i>Expires</i><b>${o.left ? "Ended " : ""}${o.full ? dshort(o.expiry) : dshort(o.expiry).replace(/ \d{4}$/, "")}</b><span class="bar"><u style="width:${pct}%"></u></span></div>
      <div class="c-fee"><i>Fees</i>${fee}${feeSub}</div>
      <div class="c-badge"><span class="pill ${t.k}">${t.t}</span></div>
      <div class="c-act">${o.actions || '<span class="go" aria-hidden="true">›</span>'}</div>
    </div>`;
  }
  const rowsHead = (full) => full ? `<div class="dx-sth full" aria-hidden="true"><span>Student</span><span>Seat &amp; shift</span><span>Joined</span><span>Expiry</span><span>Fees</span><span>Status</span><span></span></div>` : `<div class="dx-sth" aria-hidden="true"><span>Student</span><span>Seat</span><span>Expiry</span><span>Fees</span><span>Status</span><span></span></div>`;
  /** whole-row click / Enter opens the profile; buttons inside .c-act keep working */
  function bindRows(box) {
    if (box._dxBound) return; box._dxBound = true;
    const go = (el, e) => { const h = el.dataset.href; if (!h) return; if (e && (e.ctrlKey || e.metaKey)) window.open(h, "_blank"); else location.href = h; };
    box.addEventListener("click", (e) => { if (e.target.closest("a,button,select,input,.c-act")) return; const r = e.target.closest(".dx-st"); if (r) go(r, e); });
    box.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.classList && e.target.classList.contains("dx-st")) { e.preventDefault(); go(e.target, e); } });
  }
  const emptyState = (icon, title, sub) => `<div class="dx-empty"><div class="ic">${icon}</div><b>${title}</b><span>${sub || ""}</span></div>`;


  /** Call (opens the phone app) + WhatsApp. Labels show on phones. */
  function contactBtns(phone, waHref) {
    const d = String(phone || "").replace(/\D/g, ""), n = d.length === 10 ? "+91" + d : d.length === 12 && d.startsWith("91") ? "+" + d : d.length === 11 && d.startsWith("0") ? "+91" + d.slice(1) : "";
    const ph = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
    const wi = typeof WA_ICON === "string" ? WA_ICON : "WA";
    const call = n ? `<a class="dx-ic call" href="tel:${n}" title="Call ${esc(n)}" aria-label="Call">${ph}<span class="tl">Call</span></a>` : `<span class="dx-ic call off" title="No valid number">${ph}<span class="tl">Call</span></span>`;
    const wa = waHref ? `<a class="dx-ic wa" href="${esc(waHref)}" target="_blank" rel="noopener" title="WhatsApp" aria-label="WhatsApp">${wi}<span class="tl">WhatsApp</span></a>` : `<span class="dx-ic wa off" title="No valid number">${wi}<span class="tl">WhatsApp</span></span>`;
    return call + wa;
  }

  /* ---------- one "Sort & filter" menu ---------- */
  function menu(root, groups, vals, onChange) {
    root.classList.add("dx-menu");
    const label = () => groups.map((g) => { const o = g.options.find((x) => x[0] === vals[g.key]); return g.skipLabel && vals[g.key] === g.options[0][0] ? "" : (o ? o[1] : ""); }).filter(Boolean).join(" · ");
    const changed = () => groups.filter((g) => vals[g.key] !== g.options[0][0] && g.key !== groups[groups.length - 1].key).length;
    root.innerHTML = `<button type="button" class="dx-mbtn" aria-haspopup="true" aria-expanded="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18M7 12h10M10 18h4"/></svg><span class="lbl"></span><svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button>
      <div class="dx-mpanel" role="menu" hidden></div>`;
    const btn = root.querySelector(".dx-mbtn"), panel = root.querySelector(".dx-mpanel");
    const paint = () => {
      btn.querySelector(".lbl").textContent = label();
      panel.innerHTML = groups.map((g) => `<div class="mg"><div class="mh">${esc(g.title)}</div>${g.options.map(([v, l, hint]) =>
        `<button type="button" role="menuitemradio" aria-checked="${vals[g.key] === v}" data-g="${g.key}" data-v="${esc(v)}"><span class="rd"></span><span class="tx">${esc(l)}${hint ? `<small>${esc(hint)}</small>` : ""}</span></button>`).join("")}</div>`).join("")
        + `<div class="mf"><button type="button" class="done">Done</button></div>`;
    };
    const place = () => {
      panel.classList.remove("up"); panel.style.maxHeight = "";
      if (matchMedia("(max-width:639px)").matches) return;          // phones use a bottom sheet
      const r = btn.getBoundingClientRect(), need = panel.scrollHeight + 4, below = innerHeight - r.bottom - 16, above = r.top - 16;
      const up = need > below && above > below;                       // open upward when there is more room above
      panel.classList.toggle("up", up);
      panel.style.maxHeight = Math.max(180, Math.min(need, up ? above : below)) + "px";   // long lists scroll inside
    };
    const open = (on) => { panel.hidden = !on; btn.setAttribute("aria-expanded", String(on)); root.classList.toggle("open", on); document.body.classList.toggle("dx-lock", on && matchMedia("(max-width:639px)").matches); if (on) { place(); const a = panel.querySelector('[aria-checked="true"]'); if (a) panel.scrollTop = Math.max(0, a.offsetTop - 70); } };
    window.addEventListener("resize", () => { if (!panel.hidden) place(); });
    window.addEventListener("scroll", () => { if (!panel.hidden) place(); }, { passive: true });
    btn.addEventListener("click", () => open(panel.hidden));
    panel.addEventListener("click", (e) => {
      if (e.target.closest(".done")) return open(false);
      const b = e.target.closest("[data-g]"); if (!b) return;
      vals[b.dataset.g] = b.dataset.v; paint(); onChange(vals); place();
    });
    document.addEventListener("click", (e) => { if (!panel.hidden && !root.contains(e.target)) open(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !panel.hidden) { open(false); btn.focus(); } });
    paint(); return { paint };
  }

  return { chips, search, setRing, esc, tone, studentRow, contactBtns, rowsHead, bindRows, emptyState, menu, rs, dshort };
})();
