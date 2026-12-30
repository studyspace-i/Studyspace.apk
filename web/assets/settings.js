// Study Space — Settings console logic (8 sections). Used by admin/settings.html.
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  let me = null, hub = null, loaded = {};
  const can = (k) => me.role === "admin" || (me.permissions || []).includes(k);
  const isOwner = () => me.role === "admin";

  const SECTIONS = [
    ["profile", "👤", "Profile", "Library, owner & contact", () => true],
    ["brand", "🖼️", "Logo & Poster", "Center brand images", () => isOwner()],
    ["owner", "🪪", "Owner & ID", "Owner, mobile & ID image", () => isOwner()],
    ["shifts", "🕒", "Shifts & Prices", "Add, activate, change price", () => can("shifts")],
    ["wifi", "📶", "Wi-Fi Details", "Networks for students", () => can("settings")],
    ["home", "🏠", "Home Page", "Tagline, about & social", () => can("homepage")],
    ["staff", "👥", "Staff", "Team accounts & access", () => true],
    ["seats", "💺", "Seats", "Capacity, usage & blocking", () => can("settings") || can("seats")],
    ["location", "📍", "Center Location", "Map pin & address", () => isOwner()],
    ["security", "🛡️", "Login & Devices", "Where you are logged in", () => true],
    ["help", "🛟", "Support / Help", "Guides, FAQs & direct support", () => true],
  ];

  function buildNav() {
    const tabs = $("tabs");
    tabs.innerHTML = SECTIONS.filter((s) => s[4]()).map((s) => `<button type="button" role="tab" class="nav-i" data-go="${s[0]}" title="${esc(s[2])}" aria-label="${esc(s[2])}"><span class="ic" aria-hidden="true">${s[1]}</span><span class="nav-lb min-w-0"><span class="whitespace-nowrap">${s[2]}</span></span></button>`).join("");
    tabs.querySelectorAll("[data-go]").forEach((b) => (b.onclick = () => go(b.dataset.go)));
  }
  function go(id, noHash) {
    const allowed = SECTIONS.filter((s) => s[4]()).map((s) => s[0]);
    if (!allowed.includes(id)) id = "profile";
    document.querySelectorAll(".panel").forEach((p) => p.classList.toggle("on", p.dataset.panel === id));
    document.querySelectorAll("[data-go]").forEach((b) => { const on = b.dataset.go === id; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    const sec = SECTIONS.find((x) => x[0] === id), head = $("sec-head");
    if (sec && head) head.innerHTML = `<span class="ic">${sec[1]}</span><span><b>${esc(sec[2])}</b></span>`;
    if (!noHash) history.replaceState(null, "", "#" + id);
    const lazy = { staff: loadStaff, seats: loadSeats, location: loadLocation, help: loadHelp, brand: loadAccount, owner: loadAccount, shifts: loadAccount };
    if (lazy[id] && !loaded[id]) { loaded[id] = true; lazy[id](); }
    const on = document.querySelector(`[data-go="${id}"]`);
    if (on && on.scrollIntoView) on.scrollIntoView({ block: "nearest", inline: "center" });
  }
  function loadHelp() { if (window.HelpCenter) window.HelpCenter.mount($("help-root"), "admin", { role: me.role, centerName: hub.profile.libraryName }); }
  async function guarded(btn, fn) {
    if (btn) btn.disabled = true;
    try { await fn(); } catch (e) { toast(e.message, "error"); } finally { if (btn) btn.disabled = false; }
  }

  // ================= PROFILE =================
  function fillProfile() {
    const p = hub.profile;
    $("hdr-name").textContent = p.libraryName;
    const set = (id, v) => ($(id).value = v || "");
    set("p-lib", p.libraryName); set("p-cphone", p.contactPhone); set("p-cemail", p.contactEmail); set("p-alt", p.altPhone); set("p-wa", p.whatsapp);
    set("p-web", p.website); set("p-year", p.establishedYear); set("p-hours", p.openingHours); set("p-addr", p.contactAddress);
    set("p-first", p.ownerFirstName); set("p-last", p.ownerLastName); set("p-ophone", p.ownerPhone); set("p-login", p.loginEmail);
    $("p-ophone").readOnly = p.ownerRole === "admin" && !!p.ownerPhone;   // locked after verification
    if (!can("settings")) ["p-lib", "p-cphone", "p-cemail", "p-alt", "p-wa", "p-web", "p-year", "p-hours", "p-addr"].forEach((i) => { $(i).readOnly = true; });
  }
  $("save-profile").onclick = (e) => guarded(e.currentTarget, async () => {
    const body = { ownerFirstName: $("p-first").value, ownerLastName: $("p-last").value, ownerPhone: $("p-ophone").value };
    if (can("settings")) Object.assign(body, { libraryName: $("p-lib").value, contactPhone: $("p-cphone").value, contactEmail: $("p-cemail").value, altPhone: $("p-alt").value, whatsapp: $("p-wa").value, website: $("p-web").value, establishedYear: $("p-year").value, openingHours: $("p-hours").value, contactAddress: $("p-addr").value });
    const r = await api("/admin/settings/profile", { method: "PUT", body });
    toast(r.message); $("hdr-name").textContent = $("p-lib").value || "your library";
    // the header shows the CENTRE name (brand); the owner's own name only goes to the profile
    me.firstName = body.ownerFirstName; me.lastName = body.ownerLastName;
    if (can("settings") && $("p-lib").value.trim()) { me.centerName = me.libraryName = $("p-lib").value.trim(); if (acct) acct.centerName = me.centerName; }
    document.querySelectorAll("[data-user-name]").forEach((el) => (el.textContent = me.centerName || (body.ownerFirstName + " " + body.ownerLastName).trim()));
    if (typeof fillAccountMenu === "function") fillAccountMenu(me);
  });

  // ================= WIFI =================
  let editingWifi = null, wifiData = [];
  const showForm = (w) => {
    editingWifi = w ? w.id : null;
    $("w-ssid").value = w ? w.ssid : ""; $("w-pass").value = w ? w.password : ""; $("w-label").value = w ? w.label : ""; $("w-band").value = w ? w.band : "dual";
    $("wifi-form").classList.remove("hidden"); $("w-ssid").focus();
  };
  $("wifi-add").onclick = () => showForm(null);
  $("w-cancel").onclick = () => $("wifi-form").classList.add("hidden");
  $("w-save").onclick = (e) => guarded(e.currentTarget, async () => {
    const body = { ssid: $("w-ssid").value, password: $("w-pass").value, label: $("w-label").value, band: $("w-band").value };
    const cur = wifiData.find((x) => x.id === editingWifi);
    if (cur) body.isActive = cur.isActive;
    const r = editingWifi ? await api("/admin/settings/wifi-networks/" + editingWifi, { method: "PUT", body }) : await api("/admin/settings/wifi-networks", { method: "POST", body });
    wifiData = r.data; drawWifi(); $("wifi-form").classList.add("hidden"); toast(r.message);
  });
  function drawWifi() {
    $("wifi-list").innerHTML = wifiData.length ? wifiData.map((w) => `
      <div class="rounded-2xl p-4 ring-1 ${w.isActive ? "bg-white ring-slate-200" : "bg-slate-50 opacity-70 ring-slate-100"}">
        <div class="flex items-start justify-between gap-2">
          <div class="min-w-0"><div class="flex items-center gap-1.5 text-xs font-bold text-slate-500">${w.isPrimary ? "⭐ Primary" : esc(w.label || "Network")}${w.band && w.band !== "dual" ? ` · ${esc(w.band)}` : ""}</div>
            <div class="truncate text-lg font-extrabold">${esc(w.ssid)}</div></div>
          <label class="tog" title="Visible to students"><input type="checkbox" data-act="${w.id}" ${w.isActive ? "checked" : ""} ${w.legacy ? "disabled" : ""}><span></span></label>
        </div>
        <div class="mt-2 flex items-center gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm"><span class="text-slate-400">🔑</span><span class="min-w-0 flex-1 truncate font-mono" data-pw="${w.id}">${w.password ? "••••••••" : "<i class='text-slate-400'>open network</i>"}</span>
          ${w.password ? `<button class="text-xs font-bold text-primary" data-eye="${w.id}">Show</button><button class="text-xs font-bold text-slate-500" data-copy="${esc(w.password)}">Copy</button>` : ""}</div>
        <div class="mt-3 flex flex-wrap gap-2"><button class="btn btn-g btn-sm" data-edit="${w.id}">Edit</button>
          ${!w.isPrimary && !w.legacy ? `<button class="btn btn-g btn-sm" data-prim="${w.id}">Make primary</button>` : ""}
          ${!w.legacy ? `<button class="btn btn-d btn-sm" data-del="${w.id}">Delete</button>` : ""}</div>
      </div>`).join("") : `<div class="col-span-full rounded-2xl border-2 border-dashed border-slate-200 p-8 text-center text-slate-500">No Wi-Fi added yet. Click <b>+ Add network</b>.</div>`;
    const L = $("wifi-list");
    L.querySelectorAll("[data-eye]").forEach((b) => (b.onclick = () => { const w = wifiData.find((x) => x.id == b.dataset.eye), s = L.querySelector(`[data-pw="${w.id}"]`); const hid = b.textContent === "Show"; s.textContent = hid ? w.password : "••••••••"; b.textContent = hid ? "Hide" : "Show"; }));
    L.querySelectorAll("[data-copy]").forEach((b) => (b.onclick = () => navigator.clipboard.writeText(b.dataset.copy).then(() => toast("Password copied"), () => toast("Copy failed", "error"))));
    L.querySelectorAll("[data-edit]").forEach((b) => (b.onclick = () => showForm(wifiData.find((x) => x.id == b.dataset.edit))));
    L.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => confirm("Delete this Wi-Fi network?") && guarded(b, async () => { const r = await api("/admin/settings/wifi-networks/" + b.dataset.del, { method: "DELETE" }); wifiData = r.data; drawWifi(); toast(r.message); })));
    L.querySelectorAll("[data-prim]").forEach((b) => (b.onclick = () => guarded(b, async () => { const w = wifiData.find((x) => x.id == b.dataset.prim); const r = await api("/admin/settings/wifi-networks/" + w.id, { method: "PUT", body: { ...w, makePrimary: true } }); wifiData = r.data; drawWifi(); toast("Primary network updated"); })));
    L.querySelectorAll("[data-act]").forEach((c) => (c.onchange = () => guarded(null, async () => { const w = wifiData.find((x) => x.id == c.dataset.act); const r = await api("/admin/settings/wifi-networks/" + w.id, { method: "PUT", body: { ...w, isActive: c.checked } }); wifiData = r.data; drawWifi(); })));
  }

  // ================= HOME =================
  let feats = [];
  const SOC = { instagram: ["IG", "linear-gradient(135deg,#f58529,#dd2a7b,#8134af)", "@username or link"], facebook: ["f", "#1877f2", "page name or link"], youtube: ["▶", "#ff0000", "@channel or link"], x: ["X", "#0f172a", "@username or link"], telegram: ["TG", "#229ed9", "username or link"], linkedin: ["in", "#0a66c2", "profile link"], whatsapp: ["WA", "#25d366", "10-digit number or link"], website: ["🌐", "#0d9488", "yourlibrary.in"] };
  const BASE = { instagram: "https://instagram.com/", facebook: "https://facebook.com/", youtube: "https://youtube.com/@", x: "https://x.com/", telegram: "https://t.me/", linkedin: "https://linkedin.com/in/" };
  function previewUrl(k, v) {
    v = (v || "").trim(); if (!v) return "";
    if (k === "whatsapp") { if (/^https?:/i.test(v)) return v; let d = v.replace(/\D/g, ""); if (d.length === 10) d = "91" + d; return d.length >= 11 ? "https://wa.me/" + d : ""; }
    if (!/^https?:\/\//i.test(v)) { if (BASE[k] && /^@?[A-Za-z0-9._-]{2,60}$/.test(v)) return BASE[k] + v.replace(/^@/, ""); v = "https://" + v.replace(/^\/+/, ""); }
    try { const u = new URL(v); return u.hostname.includes(".") ? u.href : ""; } catch (e) { return ""; }
  }
  function drawFeats() {
    $("h-feats").innerHTML = feats.length ? feats.map((f, i) => `<span class="chip">${esc(f)}<button data-rm="${i}" aria-label="Remove">×</button></span>`).join("") : '<span class="text-sm text-slate-400">No features yet.</span>';
    $("h-feats").querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { feats.splice(+b.dataset.rm, 1); drawFeats(); }));
    const sug = ["Free Wi-Fi", "Air conditioned", "CCTV security", "Power backup", "Silent zone", "Drinking water", "Lockers", "Open 24×7"].filter((s) => !feats.includes(s));
    $("h-suggest").innerHTML = sug.map((s) => `<button class="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-blue-50 hover:text-primary" data-sg="${esc(s)}">+ ${esc(s)}</button>`).join("");
    $("h-suggest").querySelectorAll("[data-sg]").forEach((b) => (b.onclick = () => { feats.push(b.dataset.sg); drawFeats(); }));
  }
  const addFeat = () => { const v = $("h-feat-in").value.trim(); if (v && feats.length < 12 && !feats.includes(v)) feats.push(v); $("h-feat-in").value = ""; drawFeats(); };
  $("h-feat-add").onclick = addFeat;
  $("h-feat-in").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); addFeat(); } });
  function drawSocialPreview() {
    const chips = Object.keys(SOC).map((k) => { const u = previewUrl(k, $("soc-" + k).value); return u ? `<a href="${esc(u)}" target="_blank" rel="noopener" class="flex items-center gap-2 rounded-full bg-white py-1 pl-1 pr-3 text-xs font-bold text-slate-700 ring-1 ring-slate-200"><span class="soc !h-6 !w-6 !rounded-full !text-[10px]" style="background:${SOC[k][1]}">${SOC[k][0]}</span>${k[0].toUpperCase() + k.slice(1)}</a>` : ""; }).join("");
    $("soc-prev").innerHTML = chips || '<span class="text-sm text-slate-400">Nothing added yet.</span>';
  }
  function fillHome() {
    const h = hub.home;
    $("h-tag").value = h.tagline; $("h-about").value = h.aboutText; $("h-lb").checked = h.showLeaderboard; feats = [...h.features]; drawFeats();
    $("soc-grid").innerHTML = Object.keys(SOC).map((k) => `<div><label class="lbl">${k === "x" ? "X (Twitter)" : k[0].toUpperCase() + k.slice(1)}</label><div class="flex items-center gap-2"><span class="soc" style="background:${SOC[k][1]}">${SOC[k][0]}</span><input id="soc-${k}" class="inp" placeholder="${SOC[k][2]}" value="${esc((h.social || {})[k] || "")}"></div></div>`).join("");
    Object.keys(SOC).forEach((k) => $("soc-" + k).addEventListener("input", drawSocialPreview));
    const cnt = () => { $("tg-count").textContent = $("h-tag").value.length + "/255"; $("ab-count").textContent = $("h-about").value.length + "/4000"; };
    $("h-tag").oninput = cnt; $("h-about").oninput = cnt; cnt(); drawSocialPreview();
  }
  $("save-home").onclick = (e) => guarded(e.currentTarget, async () => {
    const social = {}; Object.keys(SOC).forEach((k) => (social[k] = $("soc-" + k).value));
    const r = await api("/admin/settings/home", { method: "PUT", body: { tagline: $("h-tag").value, aboutText: $("h-about").value, features: feats, showLeaderboard: $("h-lb").checked, social } });
    Object.keys(SOC).forEach((k) => ($("soc-" + k).value = (r.data.social || {})[k] || "")); drawSocialPreview(); toast(r.message);
  });

  // ================= STAFF =================
  // SECURITY NOTE: the server only ever returns (a) the signed-in account itself and
  // (b) the staff accounts of THIS study center. The filters below are a second
  // line of defence so that no other owner/admin account can ever be drawn here.
  let permOptions = [], editing = null, removing = null;
  const staffById = {};
  const initials = (s) => ((s.firstName || "?").trim()[0] || "?").toUpperCase();
  const fullName = (s) => ((s.firstName || "") + " " + (s.lastName || "")).trim() || "Unnamed";
  const fmtDay = (v) => { if (!v) return ""; const d = new Date(String(v).replace(" ", "T")); return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  const permParts = (label) => { const l = String(label), i = l.indexOf(" — "); return i < 0 ? [l, ""] : [l.slice(0, i), l.slice(i + 3)]; };
  const permTitle = (k) => { const o = permOptions.find((x) => x.key === k); return o ? permParts(o.label)[0] : k; };
  const chips = (keys) => keys.length
    ? keys.map((k) => `<span class="rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">${esc(permTitle(k))}</span>`).join("")
    : '<span class="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700">No access yet</span>';
  const contactLine = (s) => `${esc(s.email || "")}${s.phone ? " · " + esc(s.phone) : ""}`;

  function meCard(s) {
    const owner = s.role === "admin", keys = s.permissions || [];
    return `<div class="flex flex-wrap items-center gap-3 rounded-2xl border border-violet-100 bg-violet-50/60 p-4">
      <span class="grid h-11 w-11 flex-none place-items-center rounded-full bg-violet-600 font-extrabold text-white">${esc(initials(s))}</span>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2"><b class="truncate">${esc(fullName(s))}</b>
          <span class="rounded-full bg-violet-100 px-2 py-0.5 text-[11px] font-bold text-violet-700">${owner ? "Center owner" : "Staff"}</span>
          <span class="text-[11px] font-semibold text-slate-400">· You</span></div>
        <div class="mt-0.5 break-all text-xs text-slate-500">${contactLine(s)}</div>
        ${owner
          ? `<div class="mt-1 text-xs font-semibold text-violet-700">${esc((hub && hub.profile && hub.profile.libraryName) || "Your study center")} · full access</div>`
          : `<div class="mt-2 text-[11px] font-bold uppercase tracking-wide text-slate-400">Your access</div><div class="mt-1 flex flex-wrap gap-1">${chips(keys)}</div>`}
      </div></div>`;
  }

  function staffCard(s) {
    const keys = s.permissions || [];
    const toggles = permOptions.map((o) => { const [t, d] = permParts(o.label); return `<label class="flex cursor-pointer items-start justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
        <span class="min-w-0"><span class="block text-[13px] font-bold text-slate-800">${esc(t)}</span>${d ? `<span class="block text-xs text-slate-500">${esc(d)}</span>` : ""}</span>
        <span class="tog mt-0.5"><input type="checkbox" class="perm-t" value="${esc(o.key)}" ${keys.includes(o.key) ? "checked" : ""} aria-label="${esc(t)}"><span></span></span></label>`; }).join("");
    return `<div class="rounded-2xl border border-slate-200 p-4" data-sid="${esc(s._id)}">
      <div class="flex flex-wrap items-start gap-3">
        <span class="grid h-11 w-11 flex-none place-items-center rounded-full bg-blue-100 font-extrabold text-blue-700">${esc(initials(s))}</span>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2"><b class="truncate">${esc(fullName(s))}</b><span class="rounded-full bg-blue-100 px-2 py-0.5 text-[11px] font-bold text-blue-700">Staff</span></div>
          <div class="mt-0.5 break-all text-xs text-slate-500">${contactLine(s)}</div>
          ${fmtDay(s.createdAt) ? `<div class="mt-0.5 text-[11px] text-slate-400">Added ${esc(fmtDay(s.createdAt))}</div>` : ""}
        </div>
        <div class="flex gap-1.5"><button type="button" class="btn btn-g btn-sm" data-act="edit">Edit</button><button type="button" class="btn btn-d btn-sm" data-act="remove">Remove</button></div>
      </div>
      <div class="mt-3 flex flex-wrap items-center gap-1"><span class="mr-1 text-[11px] font-bold uppercase tracking-wide text-slate-400">Access</span><span class="perm-chips flex flex-wrap gap-1">${chips(keys)}</span></div>
      <details class="mt-3" ${keys.length ? "" : "open"}>
        <summary class="flex cursor-pointer items-center justify-between gap-2 text-[13px] font-bold text-slate-700">
          <span>Manage access <span class="perm-count font-semibold text-slate-400">· ${keys.length} of ${permOptions.length} on</span></span><span class="text-xs font-semibold text-blue-600">Show / hide</span></summary>
        <div class="mt-3 grid gap-2 sm:grid-cols-2">${toggles}</div>
        <div class="mt-3 flex gap-4 text-xs font-bold"><button type="button" class="text-blue-600" data-act="all">Turn all on</button><button type="button" class="text-slate-500" data-act="none">Turn all off</button></div>
      </details></div>`;
  }

  function paintAccess(card, keys) {
    card.querySelector(".perm-chips").innerHTML = chips(keys);
    card.querySelector(".perm-count").textContent = `· ${keys.length} of ${permOptions.length} on`;
  }
  async function savePerms(card) {
    const id = card.dataset.sid, prev = (staffById[id] && staffById[id].permissions) || [];
    const boxes = [...card.querySelectorAll(".perm-t")];
    const keys = boxes.filter((c) => c.checked).map((c) => c.value);
    boxes.forEach((c) => (c.disabled = true));
    try {
      await api(`/admin/staff/${id}/permissions`, { method: "PUT", body: { permissions: keys } });
      if (staffById[id]) staffById[id].permissions = keys;
      paintAccess(card, keys); toast("Access updated");
    } catch (err) {
      boxes.forEach((c) => (c.checked = prev.includes(c.value)));
      toast(err.message, "error");
    } finally { boxes.forEach((c) => (c.disabled = false)); }
  }

  async function loadStaff() {
    const owner = isOwner(), list = $("staff-list");
    $("staff-toggle").classList.toggle("hidden", !owner);
    $("staff-team-head").classList.toggle("hidden", !owner);
    $("staff-info").classList.toggle("hidden", !owner);
    $("staff-hint").innerHTML = owner
      ? "Give your team their own sign-in. New staff start with <b>no access</b> &mdash; switch on only what each person needs."
      : "Your own sign-in details and access. Only the center owner can change these.";
    list.innerHTML = '<div class="py-6 text-center text-sm text-slate-400">Loading…</div>';
    try { const { data: o } = await api("/admin/staff/permissions/options"); permOptions = o || []; } catch (e) {}
    let rows;
    try { rows = (await api("/admin/staff")).data || []; }
    catch (e) { list.innerHTML = `<div class="py-6 text-center text-sm text-red-600">${esc(e.message || "Could not load staff accounts.")}</div>`; return; }

    const myId = String(me._id || "");
    const mine = rows.find((s) => String(s._id) === myId) || { _id: myId, firstName: me.firstName, lastName: me.lastName, email: me.email, phone: me.phone, role: me.role, permissions: me.permissions || [] };
    const team = owner ? rows.filter((s) => s.role === "staff" && String(s._id) !== myId) : [];

    $("staff-me").innerHTML = meCard(mine);
    Object.keys(staffById).forEach((k) => delete staffById[k]);
    team.forEach((s) => (staffById[s._id] = s));
    $("staff-count").textContent = team.length === 1 ? "1 staff member" : team.length + " staff members";
    list.innerHTML = owner
      ? (team.length ? team.map(staffCard).join("") : '<div class="rounded-2xl border border-dashed border-slate-300 px-4 py-8 text-center"><div class="text-2xl">👥</div><div class="mt-1 text-sm font-bold text-slate-700">No staff accounts yet</div><div class="mt-0.5 text-xs text-slate-500">Tap <b>+ Add staff</b> to give a teammate their own login with limited access.</div></div>')
      : "";
  }

  function modal(id, open) { const m = $(id); m.classList.toggle("hidden", !open); m.classList.toggle("flex", !!open); }
  document.querySelectorAll("[data-close]").forEach((b) => (b.onclick = () => { modal("edit-modal", 0); modal("rm-modal", 0); }));

  $("staff-list").addEventListener("click", (ev) => {
    const btn = ev.target.closest("[data-act]"); if (!btn) return;
    const card = btn.closest("[data-sid]"); if (!card) return;
    const s = staffById[card.dataset.sid]; if (!s) return;
    const act = btn.dataset.act;
    if (act === "edit") {
      editing = s._id; $("e-first").value = s.firstName || ""; $("e-last").value = s.lastName || ""; $("e-phone").value = s.phone || ""; $("e-email").value = s.email || ""; $("e-pass").value = "";
      modal("edit-modal", 1);
    } else if (act === "remove") {
      removing = s._id; $("rm-name").textContent = fullName(s); modal("rm-modal", 1);
    } else if (act === "all" || act === "none") {
      card.querySelectorAll(".perm-t").forEach((c) => (c.checked = act === "all")); savePerms(card);
    }
  });
  $("staff-list").addEventListener("change", (ev) => {
    if (!ev.target.classList.contains("perm-t")) return;
    const card = ev.target.closest("[data-sid]"); if (card) savePerms(card);
  });

  $("rm-ok").onclick = (e) => guarded(e.currentTarget, async () => {
    await api("/admin/staff/" + removing, { method: "DELETE" });
    toast("Staff account removed"); modal("rm-modal", 0); loadStaff();
  });
  $("e-save").onclick = (e) => guarded(e.currentTarget, async () => {
    const body = { firstName: $("e-first").value.trim(), lastName: $("e-last").value.trim(), phone: $("e-phone").value.trim(), email: $("e-email").value.trim() };
    const pw = $("e-pass").value; if (pw) body.password = pw;
    await api("/admin/staff/" + editing, { method: "PUT", body });
    toast(pw ? "Details and password updated" : "Staff details updated"); modal("edit-modal", 0); loadStaff();
  });
  $("staff-toggle").onclick = () => $("staff-form").classList.toggle("hidden");
  $("staff-cancel").onclick = () => $("staff-form").classList.add("hidden");
  $("btn-add-staff").onclick = (e) => guarded(e.currentTarget, async () => {
    const { data } = await api("/admin/staff/register", { method: "POST", body: { firstName: $("staff-first").value.trim(), lastName: $("staff-last").value.trim(), phone: $("staff-phone").value.trim(), email: $("staff-email").value.trim(), password: $("staff-password").value } });
    toast("Staff account created — login: " + data.loginCredentials.email); $("staff-form").classList.add("hidden");
    ["first", "last", "phone", "email", "password"].forEach((k) => ($("staff-" + k).value = "")); loadStaff();
  });

  // ================= SEATS =================
  async function loadSeats() {
    drawSeatSummary(hub.seats || (await api("/admin/settings/seat-summary")).data);
    $("cap-card").classList.toggle("hidden", !can("settings")); $("blk-card").classList.toggle("hidden", !can("seats"));
    try {
      const { data: sh } = await api("/admin/shifts");
      const act = sh.filter((s) => s.isActive);
      $("block-shifts").innerHTML = act.length ? act.map((s) => `<label class="flex items-center gap-2"><input type="checkbox" class="bs-c" value="${s._id}"><span>${esc(s.name)}</span></label>`).join("") : '<i class="text-slate-400">No shifts yet</i>';
    } catch (e) {}
    loadBlocked();
  }
  function drawSeatSummary(s) {
    $("total-seats").value = s.total;
    const st = (n, l, c) => `<div class="stat"><b style="color:${c || "#0f172a"}">${n}</b><span>${l}</span></div>`;
    $("seat-stats").innerHTML = st(s.total + " × " + s.shifts + " = " + s.capacity, "Seats × shifts = slots") + st(s.occupied, "Booked slots", "#2563eb") + st(s.free, "Free slots", "#059669") + st((s.blockedSlots != null ? s.blockedSlots : s.blockedWhole + s.blockedShifts), "Blocked slots", "#dc2626") + st(s.expiringSoon, "Expiring in 7 days", "#d97706");
    $("seat-pct").textContent = s.occupancyPercent + "%"; $("seat-bar").style.width = s.occupancyPercent + "%";
    $("seat-bar").style.background = s.occupancyPercent > 90 ? "#dc2626" : s.occupancyPercent > 70 ? "#d97706" : "#2563eb";
    $("seat-shifts").innerHTML = s.perShift.map((x) => `<div class="rounded-xl p-3 ring-1 ring-slate-100"><div class="mb-1.5 flex justify-between text-sm"><b class="truncate">${esc(x.name)}</b><span class="text-slate-500">${x.occupied} of ${x.capacity != null ? x.capacity : x.occupied + x.available} used · ${x.available} free</span></div><div class="bar"><i style="width:${x.percent}%"></i></div></div>`).join("");
  }
  $("cap-minus").onclick = () => ($("total-seats").value = Math.max(1, +$("total-seats").value - 1));
  $("cap-plus").onclick = () => ($("total-seats").value = +$("total-seats").value + 1);
  $("btn-update-seats").onclick = (e) => guarded(e.currentTarget, async () => {
    await api("/admin/settings/seats", { method: "PUT", body: { totalSeats: +$("total-seats").value } }); toast("Seat capacity updated");
    drawSeatSummary((await api("/admin/settings/seat-summary")).data);
  });
  async function loadBlocked() {
    if (!can("seats")) { $("blocked-list").innerHTML = ""; return; }
    const { data } = await api("/admin/seats/blocks");
    const rows = [...data.wholeSeatBlocks.map((b) => ({ n: b.seatNumber, t: "Entire seat", r: b.reason, c: "red", sh: [] })), ...data.shiftBlocks.map((b) => ({ n: b.seatNumber, t: b.shiftName, r: b.reason, c: "amber", sh: [b.shiftId || b.shiftName] }))];
    $("blocked-list").innerHTML = rows.length ? rows.map((r) => `<div class="flex items-center justify-between rounded-xl bg-${r.c}-50 px-3 py-2 ring-1 ring-${r.c}-100"><span>${r.c === "red" ? "🔴" : "🟠"} <b>Seat #${r.n}</b> — ${esc(r.t)}${r.r ? ` <span class="text-slate-500">(${esc(r.r)})</span>` : ""}</span></div>`).join("") : '<p class="text-slate-400">No seats are blocked right now.</p>';
  }
  const blockBody = () => ({ seatNumber: +$("block-seat-number").value, shiftIds: [...document.querySelectorAll(".bs-c:checked")].map((c) => c.value), reason: $("block-reason").value.trim() });
  [["btn-block-seat", "/admin/seats/block"], ["btn-unblock-seat", "/admin/seats/unblock"]].forEach(([id, url]) => ($(id).onclick = (e) => guarded(e.currentTarget, async () => {
    const b = blockBody(); if (!b.seatNumber) throw new Error("Enter a seat number");
    const r = await api(url, { method: "POST", body: b }); toast(r.message); loadBlocked(); drawSeatSummary((await api("/admin/settings/seat-summary")).data);
  })));

  // ================= LOCATION =================
  let picker = null;
  async function loadLocation() {
    try {
      const { data } = await api("/admin/organization"); const badge = $("loc-badge");
      if (!data.locationReady) { $("loc-note").classList.remove("hidden"); badge.textContent = "Not set up"; return; }
      const pinned = data.latitude != null; badge.textContent = pinned ? "📍 Pinned on map" : "Not pinned yet";
      badge.className = "rounded-full px-3 py-1 text-xs font-bold " + (pinned ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700");
      picker = LocationPicker.mount($("location-picker"), { mode: "center", values: data });
    } catch (e) { toast(e.message, "error"); }
  }
  $("btn-save-location").onclick = (e) => guarded(e.currentTarget, async () => {
    if (!picker) throw new Error("Location isn't available yet — see the note above.");
    const problem = picker.validate(); if (problem) throw new Error(problem);
    const v = picker.getValue(); const r = await api("/admin/organization/location", { method: "PUT", body: v }); toast(r.message);
    $("loc-badge").textContent = v.hasPin ? "📍 Pinned on map" : "Not pinned yet";
  });

  // ================= CENTRE ACCOUNT: logo, poster, owner details, shifts shortcut =================
  let acct = null, acctLoading = null;
  async function loadAccount(force) {
    if (!acct || force === true) {
      acctLoading = acctLoading || api("/admin/center/account").then((r) => { acct = r.data; }).finally(() => { acctLoading = null; });
      try { await acctLoading; } catch (e) { toast(e.message, "error"); return; }
    }
    drawBrand(); drawOwner(); drawShiftStats();
  }
  const initialsOf = (n) => (String(n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase();
  function setImg(box, url, alt, fallback) {
    box.textContent = "";
    if (url && /^(https?:)?\/\//i.test(url) || (url && url.startsWith("/"))) {
      const img = document.createElement("img"); img.src = url; img.alt = alt; img.referrerPolicy = "no-referrer";
      img.style.cssText = "width:100%;height:100%;object-fit:cover"; img.onerror = () => { box.textContent = fallback; };
      box.appendChild(img);
    } else box.textContent = fallback;
  }
  function drawBrand() {
    if (!acct) return;
    $("brand-name").textContent = acct.centerName;
    setImg($("logo-prev"), acct.branding.logoUrl, "Center logo", initialsOf(acct.centerName));
    drawPosters();
    $("logo-del").classList.toggle("hidden", !acct.branding.logoUrl);
    $("poster-del").classList.add("hidden");
    $("logo-pick").textContent = acct.branding.logoUrl ? "Change logo" : "Upload logo";
    $("poster-pick").textContent = "Add banners"; $("poster-file").multiple = true;
    drawWelcome();
  }
  function drawPosters() {
    const box = $("poster-prev"), list = acct.branding.posters || [];
    box.className = "mt-4 grid grid-cols-2 gap-3";
    box.textContent = list.length ? "" : "No poster yet";
    list.forEach((p) => {
      const cell = document.createElement("div"); cell.className = "relative h-28 overflow-hidden rounded-xl ring-1 ring-slate-200";
      const img = document.createElement("img"); img.src = p.url; img.alt = "Poster"; img.className = "h-full w-full object-cover";
      const del = document.createElement("button"); del.type = "button"; del.textContent = "Remove"; del.className = "btn btn-d btn-sm"; del.style.cssText = "position:absolute;right:6px;top:6px";
      del.onclick = () => guarded(del, async () => {
        const r = await api(p.id ? "/admin/center/posters/" + p.id : "/admin/center/branding/poster", { method: "DELETE" });
        acct.branding = r.data; drawBrand(); toast("Poster removed");
      });
      cell.append(img, del); box.appendChild(cell);
    });
  }
  function drawWelcome() {
    if (!new URLSearchParams(location.search).has("welcome")) return;
    const o = acct.owner || {};
    const items = [
      [!!acct.branding.logoUrl, "Add your center logo", "brand"],
      [!!acct.branding.posterUrl, "Add a poster / banner", "brand"],
      [!!o.idImageUrl, "Upload the owner ID image", "owner"],
      [false, "Check your Wi-Fi, homepage text and map pin", "wifi"],
      [acct.shiftsActive > 0, "Review your shifts and prices", "shifts"],
    ];
    $("welcome-box").classList.remove("hidden");
    $("welcome-steps").innerHTML = items.map((it) => `<li class="flex items-center gap-2"><span>${it[0] ? "✅" : "⬜"}</span><button type="button" class="font-semibold text-blue-700 underline" data-go-tab="${it[2]}">${esc(it[1])}</button></li>`).join("");
    bindTabLinks($("welcome-steps"));
  }
  function bindTabLinks(root) { (root || document).querySelectorAll("[data-go-tab]").forEach((b) => { b.onclick = () => go(b.dataset.goTab); }); }
  bindTabLinks();

  async function sendImage(kind, file, btn) {
    if (!file) return;
    const fd = new FormData(); fd.append("kind", kind); fd.append("image", file);
    await guarded(btn, async () => {
      const res = await fetch("/api/admin/center/branding", { method: "POST", credentials: "include", headers: { "X-CSRF-Token": getCookie("csrf_token") || "" }, body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.success === false) throw new Error(j.message || "Upload failed");
      acct.branding = j.data; drawBrand(); refreshHeader(); toast(kind === "logo" ? "Logo saved" : "Poster saved");
    });
  }
  function refreshHeader() { if (me) { me.centerLogoUrl = acct.branding.logoUrl; me.centerName = acct.centerName; if (window.fillAccountMenu) fillAccountMenu(me); } }
  [["logo", "logo-pick", "logo-file"], ["poster", "poster-pick", "poster-file"]].forEach(([k, pick, file]) => {
    $(pick).onclick = () => $(file).click();
    $(file).onchange = async (e) => { const files = Array.from(e.target.files); e.target.value = ""; for (const f of files) await sendImage(k, f, $(pick)); };
    $(k + "-del").onclick = (e) => guarded(e.currentTarget, async () => {
      const r = await api("/admin/center/branding/" + k, { method: "DELETE" }); acct.branding = r.data; drawBrand(); refreshHeader(); toast(r.message);
    });
  });

  function drawOwner() {
    if (!acct || !acct.owner) return;
    const o = acct.owner;
    $("o-name").value = o.name || ""; $("o-mobile").value = o.mobile || ""; $("o-email").value = o.email || "";
    $("o-mobile").readOnly = !!o.mobile;
    $("o-email-badge").classList.toggle("hidden", !o.emailVerified);
    $("o-aadhaar").value = o.aadhaarMasked || "Not added yet";
    $("o-aadhaar-add").classList.toggle("hidden", !!o.aadhaarMasked);
    setImg($("o-id-prev"), o.idImageUrl, "Owner ID image", "No ID image yet");
    const card = $("o-id-prev").querySelector("img");
    if (card) {
      card.style.cssText += ";filter:blur(14px);cursor:pointer"; card.title = "Click to view";
      card.onclick = () => {
        const v = document.createElement("div"); v.style.cssText = "position:fixed;inset:0;z-index:999;background:rgba(2,6,23,.9);display:grid;place-items:center;padding:20px;cursor:zoom-out";
        const big = document.createElement("img"); big.src = o.idImageUrl; big.alt = "Owner ID"; big.style.cssText = "max-width:100%;max-height:90vh;border-radius:12px";
        v.appendChild(big); v.onclick = () => v.remove(); document.body.appendChild(v);
      };
    }
    $("o-id-pick").textContent = o.idImageUrl ? "Change ID image" : "Upload ID image";
  }
  if ($("o-mobile") && window.CenterSetup) { CenterSetup.bindMobileBox($("o-mobile")); CenterSetup.bindAadhaarBox($("o-aadhaar-new")); }
  $("o-save").onclick = (e) => guarded(e.currentTarget, async () => {
    if (!CenterSetup.mobileOk($("o-mobile").value)) throw new Error("Enter a valid 10-digit mobile number");
    const r = await api("/admin/center/owner", { method: "PUT", body: { ownerName: $("o-name").value, ownerMobile: $("o-mobile").value } });
    acct.owner.name = r.data.name; acct.owner.mobile = r.data.mobile;
    me.firstName = r.data.name.split(" ")[0]; me.lastName = r.data.name.split(" ").slice(1).join(" ");
    refreshHeader(); toast(r.message);
  });
  $("o-aadhaar-save").onclick = (e) => guarded(e.currentTarget, async () => {
    const p = CenterSetup.aadhaarProblem($("o-aadhaar-new").value); if (p) throw new Error(p);
    const r = await api("/admin/center/aadhaar", { method: "POST", body: { aadhaar: $("o-aadhaar-new").value } });
    acct.owner.aadhaarMasked = r.data.aadhaarMasked; drawOwner(); toast(r.message);
  });
  $("o-id-pick").onclick = () => $("o-id-file").click();
  $("o-id-file").onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ""; if (!f) return;
    guarded($("o-id-pick"), async () => {
      const fd = new FormData(); fd.append("photo", f);
      const res = await fetch("/api/admin/center/owner-id-image", { method: "POST", credentials: "include", headers: { "X-CSRF-Token": getCookie("csrf_token") || "" }, body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || j.success === false) throw new Error(j.message || "Upload failed");
      acct.owner.idImageUrl = j.data.idImageUrl; drawOwner(); toast("ID image saved");
    });
  };

  function drawShiftStats() {
    if (!acct) return;
    $("shift-stats").innerHTML = [[acct.shiftsTotal, "Shifts"], [acct.shiftsActive, "Active shifts"], [acct.totalSeats, "Seats"]]
      .map((x) => `<div class="stat"><b>${esc(x[0])}</b><span>${x[1]}</span></div>`).join("");
  }

  // ================= BOOT =================
  (async () => {
    me = await guardRole(["admin", "staff"]); if (!me) return;
    renderAdminNav("/admin/settings.html", me);
    // If the hub request fails we STILL draw the page (tabs, staff, billing, help) and show the real reason,
    // instead of leaving a blank screen.
    let loadErr = "";
    try { hub = (await api("/admin/settings/hub")).data; }
    catch (e) {
      loadErr = (e && e.message) || "Could not load your settings.";
      hub = { organizationId: me.organizationId || "", isOwner: me.role === "admin", extrasReady: false,
        profile: { libraryName: "", ownerFirstName: me.firstName || "", ownerLastName: me.lastName || "", ownerRole: me.role, loginEmail: me.email || "", ownerPhone: me.phone || "",
          contactPhone: "", contactEmail: "", contactAddress: "", altPhone: "", whatsapp: "", website: "", establishedYear: "", openingHours: "" },
        home: { tagline: "", aboutText: "", features: [], social: {}, showLeaderboard: true }, wifi: [], seats: null, platforms: [] };
    }
    if (loadErr) {
      const box = document.createElement("div");
      box.className = "mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800";
      box.innerHTML = `<b>⚠️ Some settings could not be loaded.</b><div class="mt-1 break-words">${esc(loadErr)}</div><button type="button" class="btn btn-p btn-sm mt-3" id="hub-retry">↻ Try again</button>`;
      const main = document.querySelector("main"); if (main) main.insertBefore(box, main.children[1] || null);
      $("hub-retry").onclick = () => location.reload();
    }
    const vh = document.querySelector('a[href="/index.html"][target]'); if (vh) vh.href = "/center.html?org=" + hub.organizationId;
    $("no-access-notice").classList.toggle("hidden", can("settings") || can("seats") || can("homepage"));
    buildNav();
    const safe = (fn) => { try { fn(); } catch (e) { console.error("Settings:", e); } };
    safe(fillProfile);
    if (can("homepage")) safe(fillHome);
    if (can("settings")) safe(() => { wifiData = hub.wifi; drawWifi(); });
    const wantWelcome = new URLSearchParams(location.search).has("welcome");
    go((location.hash || (wantWelcome ? "#brand" : "#profile")).slice(1), true);
    window.addEventListener("hashchange", () => go(location.hash.slice(1), true));
  })();
})();
