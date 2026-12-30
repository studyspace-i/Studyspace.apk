// Study Space — logged-in user home (shown on / when signed in). Uses api() from main.js.
(function () {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const inr = (n) => "₹" + Number(n || 0).toLocaleString("en-IN");
  const stat = (l, v, note) => `<div class="uh-stat"><small>${l}</small><b>${v}</b>${note ? `<span class="text-xs text-gray-400">${note}</span>` : ""}</div>`;
  const act = (href, icon, t, s) => `<a class="uh-act" href="${href}"><span class="i">${icon}</span><span><b>${t}</b><span class="s">${s}</span></span></a>`;
  const hrs = (m) => (Math.round(((m || 0) / 60) * 10) / 10) + " hrs";

  function accountCard(user) {
    const box = $("#uh-account");
    const initials = ((user.firstName || "?")[0] + ((user.lastName || "")[0] || "")).toUpperCase();
    box.innerHTML = `<div class="flex items-center gap-3"><div class="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-sky-500 text-lg font-extrabold text-white">${esc(initials)}</div>
      <div class="min-w-0"><div class="truncate font-extrabold">${esc((user.firstName + " " + (user.lastName || "")).trim())}</div><div class="truncate text-xs text-gray-500">${esc(user.email || "")}</div></div></div>
      <div class="mt-3 flex flex-wrap gap-2 text-[11px] font-bold"><span class="rounded-full bg-gray-100 px-2.5 py-1 capitalize text-gray-600">${esc(user.role)}</span></div>`;
  }

  async function student(user) {
    $("#uh-actions").innerHTML = act("/student/dashboard.html", "📊", "My Dashboard", "Study timer, streak & to-do") + act("/student/calendar.html", "📅", "Study Calendar", "Plan and track every day") + act("/student/notifications.html", "🔔", "Notifications", "Updates from your library") + act("/student/profile.html", "👤", "My Profile", "Details & change requests") + act("/find-centers.html", "📍", "Find Centers", "Study centers near you");
    const [ms, ss, id] = await Promise.allSettled([api("/student/membership-status"), api("/student/study-stats"), api("/student/digital-id")]);
    const m = ms.status === "fulfilled" ? ms.value.data : null, s = ss.status === "fulfilled" ? ss.value.data : null, d = id.status === "fulfilled" ? id.value.data : null;
    const dl = m && typeof m.daysLeft === "number" ? m.daysLeft : null;
    $("#uh-stats").innerHTML = stat("Membership", dl === null ? "Not set up" : dl < 0 ? "Overdue " + Math.abs(dl) + "d" : dl + " days left") + stat("Streak", s ? (s.currentStreak || 0) + " 🔥" : "–") + stat("Studied today", s ? (s.todayMinutes || 0) + " min" : "–") + stat("All-time", s ? hrs(s.totalMinutesAllTime) : "–");
    $("#uh-membership").innerHTML = d ? `<div class="rounded-3xl bg-gradient-to-br from-primary to-blue-800 p-5 text-white shadow-lg"><div class="text-xs uppercase tracking-widest text-blue-100">Digital Library Card</div><div class="mt-1 text-lg font-extrabold">${esc(d.name)}</div><div class="text-sm text-blue-100">${esc(d.libraryCardNumber)}</div>
      <div class="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm"><span>Seat <b>#${esc(d.seatNumber)}</b></span><span>Status <b>${esc(d.status)}</b></span><span>Expires <b>${new Date(d.expiryDate).toLocaleDateString("en-IN")}</b></span></div>
      <div class="mt-1 text-sm text-blue-100">${(d.shifts || []).map((x) => esc(x.name + " (" + x.time + ")")).join(", ")}</div></div>`
      : `<div class="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"><b>Your membership isn't set up yet.</b> Visit your library to complete admission — your seat and digital card will appear here.</div>`;
  }

  async function admin(user) {
    const perm = (k) => user.role === "admin" || (user.permissions || []).includes(k);
    $("#uh-actions").innerHTML = act("/admin/dashboard.html", "📊", "Admin Dashboard", "Overview of your center") + (perm("students") ? act("/admin/students.html", "🎓", "Students", "Search & manage students") + act("/admin/add-student.html", "➕", "Add Student", "New admission in seconds") : "") + (perm("seats") ? act("/admin/seats.html", "💺", "Seats", "Live seat layout") : "") + (perm("shifts") ? act("/admin/shifts.html", "⏰", "Shifts", "Timings & capacity") : "") + act("/admin/settings.html", "⚙️", "Settings", "Center & account settings");
    try {
      const { data: d } = await api("/admin/dashboard-stats");
      $("#uh-stats").innerHTML = stat("Students", d.totalStudents, d.activeStudents + " active") + stat("Seat slots booked", d.occupiedSeatSlots + " / " + d.totalSeatSlots, d.totalSeats + " seats × " + d.totalActiveShifts + " shifts") + stat("Revenue today", inr(d.revenueToday)) + stat("Total revenue", inr(d.totalRevenue));
    } catch (e) { $("#uh-stats").innerHTML = fail("We couldn't load your center stats."); }
    if (perm("students")) attention(user);
  }

  // "Needs attention": the few students whose membership is overdue or ending soon (tap one to open the profile).
  async function attention(user) {
    const box = $("#uh-attn"); if (!box || !window.DX) return;
    try {
      const { data } = await api("/admin/memberships/expiring?days=7&overdue=36500");
      const rows = (data || []).sort((a, b) => a.daysLeft - b.daysLeft);
      if (!rows.length) { box.innerHTML = `<h2 class="mb-3 text-sm font-extrabold uppercase tracking-wide text-gray-500">Needs attention</h2>` + DX.emptyState("🎉", "All clear", "No overdue or expiring memberships."); return; }
      box.innerHTML = `<div class="mb-3 flex items-center justify-between"><h2 class="text-sm font-extrabold uppercase tracking-wide text-gray-500">Needs attention <span class="dx-badge hot">${rows.length}</span></h2><a href="/admin/dashboard.html#expiring" class="text-xs font-bold text-primary">See all →</a></div><div class="dx-stl">`
        + rows.slice(0, 5).map((m) => DX.studentRow({ href: `/admin/student-detail.html?id=${m.studentId._id}`, user: m.studentId.userId, card: m.studentId.libraryCardNumber, phone: m.studentId.userId.phone, seat: m.seatNumber, shifts: (m.shifts || []).map((x) => x.name), expiry: m.expiryDate, days: m.daysLeft, due: m.totalDue, actions: DX.contactBtns(m.studentId.userId.phone, "") })).join("") + `</div>`;
      DX.bindRows(box);
    } catch (e) { box.innerHTML = ""; }
  }

  const skel = (n, h) => Array.from({ length: n }, () => `<div class="uh-skel" style="height:${h}px"></div>`).join("");
  const fail = (msg) => `<div class="uh-err col-span-full">${msg} <button type="button" data-retry>Retry</button></div>`;

  async function init() {
    $("#uh-stats").innerHTML = skel(4, 86);
    $("#uh-actions").innerHTML = skel(4, 70);
    $("#uh-account").innerHTML = skel(1, 190);
    let user;
    try { user = (await api("/auth/check")).data; } catch (e) { return; }
    document.documentElement.classList.add("ds-authed");
    document.querySelectorAll("[data-user-name]").forEach((el) => (el.textContent = (user.firstName + " " + (user.lastName || "")).trim()));
    const h = new Date().getHours();
    $("#uh-greet").textContent = (h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening") + ", " + user.firstName + " 👋";
    $("#uh-date").textContent = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
    const isAdmin = user.role === "admin" || user.role === "staff";
    $("#uh-sub").textContent = isAdmin ? "Your study center at a glance." : "Your study progress and membership at a glance.";
    accountCard(user);
    const acc = document.getElementById("home-acc");
    if (acc && typeof accountMenuHtml === "function") {
      window.__dsUser = user;
      acc.innerHTML = accountMenuHtml(user.role === "student" ? STUDENT_MENU : ADMIN_MENU, user, "/index.html");
      wireAccountMenu();
    }
    try { await (isAdmin ? admin(user) : student(user)); } catch (e) {
      $("#uh-actions").innerHTML = fail("We couldn't load your shortcuts.");
    }
  }
  document.addEventListener("click", (e) => { if (e.target.closest("[data-retry]")) init(); });

  // glass bar: condense + progress line while scrolling
  const top = document.getElementById("home-top"), bar = top && top.querySelector(".ds-progress");
  if (top) {
    let t = false;
    const up = () => { t = false; const y = window.scrollY || 0, max = Math.max(1, document.documentElement.scrollHeight - innerHeight); top.classList.toggle("scrolled", y > 8); bar.style.setProperty("--p", Math.min(1, y / max).toFixed(4)); };
    addEventListener("scroll", () => { if (!t) { t = true; requestAnimationFrame(up); } }, { passive: true });
    up();
  }
  init();
})();
