// Shared helpers for every /admin/*.html and /student/*.html page.
// Depends on assets/main.js being loaded first (provides api(), toast()).

/** Redirects to login if not authenticated, or to the homepage if the role
 *  isn't allowed. Pass a single role ("student") or an array of allowed
 *  roles (["admin", "staff"]). Returns the user object on success. */
async function guardRole(allowedRoles) {
  const allowed = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
  try {
    const { data } = await api("/auth/check");
    if (!allowed.includes(data.role)) {
      if (typeof toast === "function") {
        toast(`This page needs a ${allowed.join(" or ")} account — you're logged in as "${data.role}".`, "error");
      }
      setTimeout(() => { window.location.href = "/index.html"; }, 1200);
      return null;
    }
    // Centre accounts show the CENTRE name (the brand). The owner's own name is only for the profile.
    const shownName = (data.role === "admin" || data.role === "staff") && (data.centerName || data.libraryName)
      ? (data.centerName || data.libraryName)
      : `${data.firstName} ${data.lastName || ""}`.trim();
    document.querySelectorAll("[data-user-name]").forEach((el) => { el.textContent = shownName; });
    // Not admitted yet: only Find a library, My requests and My profile are open.
    if (data.role === "student" && !data.organizationId && location.pathname.startsWith("/student/")) {
      location.replace(location.pathname.includes("profile") ? "/student/account.html" : "/student/requests.html");
      return null;
    }
    window.__dsUser = data;
    fillAccountMenu(data);
    return data;
  } catch (e) {
    window.location.href = "/login.html";
    return null;
  }
}

const ADMIN_NAV_ITEMS = [
  ["/admin/dashboard.html", "Dashboard", null],
  ["/admin/students.html", "Students", null],
  ["/admin/add-student.html", "Add Student", "students"],
  ["/admin/seats.html", "Seats", "seats"],
  ["/admin/shifts.html", "Shifts", "shifts"],
  ["/admin/join-requests.html", "Admission Requests", "students"],
  ["/admin/change-requests.html", "Change Requests", "students"],
  ["/admin/notifications.html", "🔔 Notifications", "students"],
  ["/admin/settings.html", "Settings", null],
];

const STUDENT_NAV_ITEMS = [
  ["/student/dashboard.html", "Dashboard", null],
  ["/student/notifications.html", "🔔 Notifications", null],
  ["/student/calendar.html", "Study Calendar", null],
  ["/student/profile.html", "My Profile", null],
  ["/student/contact.html", "💬 Contact", null],
];

/* ---------- One account menu (profile + settings + logout) ---------- */
const MENU_ICONS = {
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h0a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h0a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v0a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  id: '<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="8" cy="12" r="2"/><path d="M13 10h6M13 14h4"/>',
  receipt: '<path d="M4 2v20l3-2 2 2 3-2 3 2 2-2 3 2V2l-3 2-2-2-3 2-3-2-2 2z"/><path d="M8 8h8M8 12h8"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="m10.85 12.15 8.15-8.15M18 5l2 2M15 8l2 2"/>',
  shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
  trash: '<path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/>',
  help: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4M12 17h.01"/>',
  chevron: '<polyline points="6 9 12 15 18 9"/>',
};
const mi = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${MENU_ICONS[k]}</svg>`;
/* [href, title, subtitle, icon, permission] — these live in the account menu, not in the top bar. */
const STUDENT_MENU = [
  ["/student/profile.html", "My Profile", "Personal details & photo", "user", null],
  ["/student/profile.html#sec-aadhaar", "Aadhaar & documents", "View or update your card", "id", null],
  ["/student/profile.html#sec-payments", "Payments & receipts", "Your fee history", "receipt", null],
  ["/student/profile.html#sec-password", "Change password", "Keep your account safe", "key", null],
];
const ADMIN_MENU = [
  ["/admin/settings.html", "Settings", "Center, staff, seats & more", "gear", null],
  ["/admin/security.html", "Security", "Password & login protection", "shield", null],
  ["/admin/deleted-accounts.html", "Deleted accounts", "Removed or left students", "trash", "students"],
  ["/admin/settings.html#help", "Help & support", "Guides and direct support", "help", null],
];
const MENU_PAGES = ["/student/profile.html", "/admin/settings.html"];   // not shown as separate top-bar icons any more

function fillAccountMenu(u) {
  if (!u) return;
  const isCentre = (u.role === "admin" || u.role === "staff") && !!(u.centerName || u.libraryName);
  const personName = `${u.firstName || ""} ${u.lastName || ""}`.trim();
  // Centre accounts: the top-right button shows the CENTRE name + logo. Owner's own name is only a small "managed by" line.
  const name = isCentre ? (u.centerName || u.libraryName) : (personName || "Account");
  const ini = isCentre
    ? (name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("") || "?").toUpperCase()
    : ((u.firstName || "?")[0] + ((u.lastName || "")[0] || "")).toUpperCase();
  const role = u.role === "admin" ? "Owner" : u.role === "staff" ? "Staff" : "Student";
  const sub = isCentre ? (u.role === "admin" && personName ? "Managed by " + personName : (u.email || role)) : (u.email || role);
  document.querySelectorAll("[data-av]").forEach((e) => {
    e.textContent = "";
    if (isCentre && u.centerLogoUrl && /^https?:\/\//i.test(u.centerLogoUrl)) {
      const img = document.createElement("img");
      img.src = u.centerLogoUrl; img.alt = ""; img.referrerPolicy = "no-referrer";
      img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:inherit;display:block";
      img.onerror = () => { e.textContent = ini; };
      e.appendChild(img);
    } else e.textContent = ini;
  });
  document.querySelectorAll("[data-acc-name]").forEach((e) => { e.textContent = name; e.title = name; });
  document.querySelectorAll("[data-acc-sub]").forEach((e) => { e.textContent = sub; });
  document.querySelectorAll("[data-acc-role]").forEach((e) => { e.textContent = role; });
}

function accountMenuHtml(items, user, activePath) {
  const rows = items
    .filter(([, , , , perm]) => !perm || !user || user.role === "admin" || (user.permissions || []).includes(perm))
    .map(([href, t, sub, ic]) => `<a role="menuitem" tabindex="-1" class="ds-mi${href.split("#")[0] === activePath && !href.includes("#") ? " on" : ""}" href="${href}"><span class="ic">${mi(ic)}</span><span class="tx"><b>${t}</b><small>${sub}</small></span></a>`)
    .join("");
  return `
    <div class="ds-acc" id="ds-acc">
      <button type="button" class="ds-acc-btn" aria-haspopup="menu" aria-expanded="false" aria-controls="ds-acc-menu" title="Account &amp; settings" aria-label="Account and settings">
        <span class="av" data-av aria-hidden="true">?</span><span class="gear" aria-hidden="true">${mi("gear")}</span>
        <b class="nm" data-acc-name>…</b><span class="chev" aria-hidden="true">${mi("chevron")}</span>
      </button>
      <div class="ds-acc-menu" id="ds-acc-menu" role="menu" aria-label="Account menu" hidden>
        <div class="ds-acc-head"><span class="av lg" data-av aria-hidden="true">?</span>
          <span class="who"><b data-acc-name>Account</b><small data-acc-sub></small></span><span class="role" data-acc-role></span></div>
        <div class="ds-acc-list">${rows}</div>
        <div class="ds-acc-foot"><button type="button" role="menuitem" tabindex="-1" data-action="logout" class="ds-mi out"><span class="ic">${navSvg("logout")}</span><span class="tx"><b>Log out</b><small>End this session on this device</small></span></button></div>
      </div>
    </div>`;
}

function wireAccountMenu() {
  const box = document.getElementById("ds-acc"); if (!box) return;
  const btn = box.querySelector(".ds-acc-btn"), menu = box.querySelector(".ds-acc-menu");
  const items = () => Array.from(menu.querySelectorAll("[role=menuitem]"));
  const close = (focusBtn) => { menu.hidden = true; box.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); if (focusBtn) btn.focus(); };
  const open = (focusFirst) => { menu.hidden = false; box.classList.add("open"); btn.setAttribute("aria-expanded", "true"); if (focusFirst) { const f = items()[0]; f && f.focus(); } };
  btn.addEventListener("click", () => (menu.hidden ? open(false) : close(false)));
  btn.addEventListener("keydown", (e) => { if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); open(true); } });
  menu.addEventListener("keydown", (e) => {
    const list = items(), i = list.indexOf(document.activeElement);
    if (e.key === "Escape") { e.preventDefault(); close(true); }
    else if (e.key === "ArrowDown") { e.preventDefault(); list[(i + 1) % list.length].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
    else if (e.key === "Tab") close(false);
  });
  document.addEventListener("click", (e) => { if (!menu.hidden && !box.contains(e.target)) close(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !menu.hidden) close(true); });
  window.addEventListener("resize", () => close(false), { passive: true });
  menu.querySelectorAll("a.ds-mi").forEach((a) => a.addEventListener("click", () => close(false)));
  menu.querySelectorAll("[data-action='logout']").forEach((b) => b.addEventListener("click", logout));
  fillAccountMenu(window.__dsUser);
}

/* Line icons (24x24, stroke) for the top navigation bar, keyed by page. */
const NAV_ICONS = {
  "/admin/dashboard.html": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  "/student/dashboard.html": '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  "/admin/students.html": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  "/admin/add-student.html": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" y1="8" x2="19" y2="14"/><line x1="22" y1="11" x2="16" y2="11"/>',
  "/admin/join-requests.html": '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M19 8v6M22 11h-6"/>',
  "/admin/change-requests.html": '<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>',
  "/admin/notifications.html": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  "/student/notifications.html": '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  "/admin/seats.html": '<path d="M19 9V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v3"/><path d="M3 16a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5a2 2 0 0 0-4 0v1.5a.5.5 0 0 1-.5.5h-9a.5.5 0 0 1-.5-.5V11a2 2 0 0 0-4 0z"/><path d="M5 18v2"/><path d="M19 18v2"/>',
  "/admin/shifts.html": '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  "/admin/settings.html": '<line x1="21" y1="4" x2="14" y2="4"/><line x1="10" y1="4" x2="3" y2="4"/><line x1="21" y1="12" x2="12" y2="12"/><line x1="8" y1="12" x2="3" y2="12"/><line x1="21" y1="20" x2="16" y2="20"/><line x1="12" y1="20" x2="3" y2="20"/><line x1="14" y1="2" x2="14" y2="6"/><line x1="8" y1="10" x2="8" y2="14"/><line x1="16" y1="18" x2="16" y2="22"/>',
  "/student/calendar.html": '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  "/admin/contact.html": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  "/student/contact.html": '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  "/student/profile.html": '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  fallback: '<circle cx="12" cy="12" r="9"/>',
};
const navSvg = (key) => `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${NAV_ICONS[key] || NAV_ICONS.fallback}</svg>`;

/* Link groups (thin dividers between them) so the bar reads as sections. */
const NAV_GROUPS = {
  "/admin/dashboard.html": 0,
  "/admin/students.html": 1, "/admin/add-student.html": 1,
  "/admin/seats.html": 2, "/admin/shifts.html": 2,
  "/admin/join-requests.html": 3, "/admin/change-requests.html": 3, "/admin/notifications.html": 3,
  "/admin/settings.html": 4, "/admin/contact.html": 4,
  "/student/dashboard.html": 0,
  "/student/notifications.html": 1, "/student/calendar.html": 1,
  "/student/profile.html": 2, "/student/contact.html": 2,
};

/** Renders the liquid-glass top navigation bar as ONE line (no scrolling):
 *  brand, page links and ONE account menu (profile, settings, logout). Layout adapts per screen width in
 *  assets/responsive.css (icons only on phones, labels when there is room). */
function renderDashboardNav(items, activePath, user) {
  const visibleItems = items.filter(([href, , perm]) => {
    if (MENU_PAGES.includes(href)) return false;          // lives in the account menu
    if (!perm) return true;
    if (!user) return true; // student nav has no permission keys, always shown
    return user.role === "admin" || (user.permissions || []).includes(perm);
  });

  const cleanLabel = (raw) => String(raw).replace(/^[^\p{L}\p{N}]+/u, "").trim(); // drop leading emoji
  let lastGroup = null;
  const links = visibleItems
    .map(([href, rawLabel]) => {
      const label = cleanLabel(rawLabel);
      const active = href === activePath;
      const badge = href === "/student/notifications.html"
        ? `<span data-notif-badge class="hidden rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">0</span>`
        : /\/contact\.html$/.test(href)
          ? `<span data-support-badge class="hidden rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">0</span>`
          : "";
      const g = NAV_GROUPS[href];
      const sep = lastGroup !== null && g !== undefined && g !== lastGroup ? '<span class="ds-sep" aria-hidden="true"></span>' : "";
      if (g !== undefined) lastGroup = g;
      return `${sep}<a href="${href}" class="ds-ni${active ? " on" : ""}" title="${label}" aria-label="${label}"${active ? ' aria-current="page"' : ""}>
        <span class="ic">${navSvg(href)}${badge}</span><span class="lb">${label}</span></a>`;
    })
    .join("");

  document.body.classList.add("ds-has-top");
  document.getElementById("dashboard-nav").innerHTML = `
    <header class="ds-top${visibleItems.length <= 6 ? " few" : ""}">
      <div class="ds-glass">
        <div class="ds-bar-row">
          <a href="/index.html" class="ds-top-brand" title="Study Space — home" aria-label="Study Space home">
            <span class="logo">📚</span><span class="name">Study Space</span>
          </a>
          <nav class="ds-top-nav" aria-label="Main navigation">${links}</nav>
          <div class="ds-top-right">${accountMenuHtml(items === ADMIN_NAV_ITEMS ? ADMIN_MENU : STUDENT_MENU, user, activePath)}</div>
        </div>
        <div class="ds-progress" aria-hidden="true"><i></i></div>
      </div>
    </header>`;

  // Condense the bar + fill the progress line while the page scrolls.
  const top = document.querySelector(".ds-top");
  const bar = top.querySelector(".ds-progress");
  let ticking = false;
  const update = () => {
    ticking = false;
    const y = window.scrollY || document.documentElement.scrollTop || 0;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    top.classList.toggle("scrolled", y > 8);
    bar.style.setProperty("--p", Math.min(1, y / max).toFixed(4));
  };
  window.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
  window.addEventListener("resize", update, { passive: true });
  update();

  // main.js wires up [data-action=logout] on DOMContentLoaded, but this nav is
  // injected after that fires, so bind it here too.
  wireAccountMenu();
  window.dispatchEvent(new Event("ds-nav-ready")); // lets the Contact widget paint its unread badge
}

function renderAdminNav(activePath, user) {
  setTimeout(() => watchJoinRequests(user), 0);
  renderDashboardNav(ADMIN_NAV_ITEMS, activePath, user);
}
function renderStudentNav(activePath) {
  renderDashboardNav(STUDENT_NAV_ITEMS, activePath, null);
  // Live notification badge + "you have a notification" popup on every student page.
  startStudentNotifications();
}

/** Loads assets/notifications.js on demand, then starts polling for new notifications. */
function startStudentNotifications() {
  const go = () => { try { NotifLive.start(); } catch (e) {} };
  if (typeof NotifLive !== "undefined") { go(); return; }
  const existing = document.getElementById("notifications-js");
  if (existing) { existing.addEventListener("load", go); return; }
  const sc = document.createElement("script");
  sc.id = "notifications-js";
  sc.src = "/assets/notifications.js?v=1";
  sc.onload = go;
  document.head.appendChild(sc);
}

/**
 * Renders a live, second-by-second Indian Standard Time clock into the
 * element with the given id, and keeps it ticking. Call once per page.
 */
function startLiveClock(elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  function tick() {
    const now = new Date();
    const dateStr = now.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
    const timeStr = now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true, timeZone: "Asia/Kolkata" });
    el.innerHTML = `<div class="text-xs text-gray-400">${dateStr}</div><div class="font-mono text-lg font-bold tracking-wide">${timeStr} <span class="text-xs font-normal text-gray-400">IST</span></div>`;
  }
  tick();
  setInterval(tick, 1000);
}

/** Call after guardRole() on pages that require a specific staff permission
 *  (e.g. add-student.html needs 'students'). Owner (role='admin') always
 *  passes. If the user lacks it, replaces the page body with a friendly
 *  no-access message and returns false so the caller can stop loading data. */
function requirePagePermission(user, key, label) {
  const allowed = user.role === "admin" || (user.permissions || []).includes(key);
  if (!allowed) {
    document.querySelectorAll("main").forEach((el) => {
      el.innerHTML = `
        <div class="mx-auto max-w-md rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-800">
          <div class="mb-2 text-2xl">🔒</div>
          <p class="font-semibold">You don't have access to ${label}</p>
          <p class="mt-1 text-sm">Ask the library owner to grant you the "${label}" permission from Settings.</p>
          <a href="/admin/dashboard.html" class="mt-3 inline-block text-sm font-medium text-primary hover:underline">Back to Dashboard</a>
        </div>`;
    });
  }
  return allowed;
}

/** Simple debounce helper — delays calling fn until `wait` ms after the
 *  last call, so "search as you type" doesn't fire an API call per keystroke. */
function debounce(fn, wait) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), wait);
  };
}


// ---------------------------------------------------------------------------
// WhatsApp helpers (manual share — no API, no cost). They only build a
// wa.me link with a ready-written message; the admin presses "Send" inside
// WhatsApp themselves.
// ---------------------------------------------------------------------------

/** Normalises an Indian mobile number to the 91XXXXXXXXXX form wa.me wants. */
function waNumber(phone) {
  const d = String(phone || "").replace(/\D/g, "");
  if (d.length === 10) return "91" + d;
  if (d.length === 12 && d.startsWith("91")) return d;
  if (d.length === 11 && d.startsWith("0")) return "91" + d.slice(1);
  return d.length >= 11 ? d : "";
}

/** Returns a wa.me URL with the message pre-filled, or "" if the number is unusable. */
function waLink(phone, message) {
  const n = waNumber(phone);
  return n ? `https://wa.me/${n}?text=${encodeURIComponent(message)}` : "";
}

const WA_ICON = `<svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true"><path d="M20.5 3.5A11.8 11.8 0 0 0 12 0C5.4 0 .1 5.3.1 11.9c0 2.1.6 4.1 1.6 5.9L0 24l6.4-1.7a11.9 11.9 0 0 0 5.6 1.4c6.6 0 11.9-5.3 11.9-11.9 0-3.2-1.2-6.1-3.4-8.3zM12 21.7a9.9 9.9 0 0 1-5-1.4l-.4-.2-3.8 1 1-3.7-.2-.4a9.8 9.8 0 0 1-1.5-5.2C2.1 6.4 6.5 2 12 2c2.6 0 5.1 1 6.9 2.9a9.7 9.7 0 0 1 2.9 6.9c0 5.4-4.4 9.9-9.8 9.9zm5.4-7.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1l-1 1.2c-.2.2-.4.2-.7.1a8 8 0 0 1-4-3.5c-.3-.5.3-.5.9-1.6.1-.2 0-.4 0-.5l-.9-2.1c-.2-.5-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5 1.9.8 2.6.9 3.6.7.6-.1 1.8-.7 2-1.4.3-.7.3-1.3.2-1.4-.1-.1-.3-.2-.6-.3z"/></svg>`;

/** Compact green WhatsApp button (anchor). Disabled look when no valid number. */
function waButtonHtml(phone, message, label, extraClass) {
  const href = waLink(phone, message);
  const base = "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ";
  if (!href) {
    return `<span title="No valid mobile number" class="${base}cursor-not-allowed bg-gray-100 text-gray-400 ${extraClass || ""}">${WA_ICON}${label || "WhatsApp"}</span>`;
  }
  return `<a href="${href}" target="_blank" rel="noopener" class="${base}bg-emerald-500 text-white hover:bg-emerald-600 ${extraClass || ""}">${WA_ICON}${label || "WhatsApp"}</a>`;
}

/** Long, friendly WhatsApp welcome sent right after admission. */
function buildWelcomeMessage(d) {
  const L = [];
  L.push(`🎉 *Welcome to ${d.libraryName}, ${d.name}!* 🎉`);
  L.push("");
  L.push("Your admission is confirmed and your seat is ready. We're glad to have you with us — focus, study hard and make it count. 📚✨");
  L.push("");
  L.push("📋 *YOUR MEMBERSHIP*");
  L.push(`🪪 Library Card: *${d.cardNumber}*`);
  if (d.seat) L.push(`💺 Seat No.: *#${d.seat}*`);
  if (d.shifts) L.push(`⏰ Shift(s): *${d.shifts}*`);
  if (d.startDate) L.push(`📅 Joined on: *${d.startDate}*`);
  if (d.expiryDate) L.push(`⏳ Valid till: *${d.expiryDate}*`);
  if (d.amount != null) L.push(`💰 Fee received: *₹${Number(d.amount).toLocaleString("en-IN")}*`);
  L.push("");
  L.push("🔐 *YOUR LOGIN DETAILS*");
  if (d.loginUrl) L.push(`🌐 Website: ${d.loginUrl}`);
  L.push(`📧 Email (Login ID): *${d.email}*`);
  L.push(`🔑 Temporary Password: *${d.password}*`);
  L.push("");
  L.push("⚠️ *Important – please change your password after your first login:*");
  L.push("1️⃣ Login → open *My Profile* → *Change Password*");
  L.push("2️⃣ Enter your *current password* (the one above)");
  L.push("3️⃣ Enter a *new password* and *confirm* it");
  L.push("4️⃣ Tap *Save*");
  L.push("👉 Choose a password you can remember, and never share it with anyone.");
  L.push("");
  L.push("With your login you can see your seat, study calendar, attendance and Wi-Fi details anytime.");
  L.push("");
  L.push("Need help? Just reply to this message. 🙏");
  L.push(`— Team *${d.libraryName}*`);
  return L.join("\n");
}

// ---------------------------------------------------------------------------
// Days-left helpers + smart renewal messages
// ---------------------------------------------------------------------------

/** Wording for a signed daysLeft: 5 → "5 days left", 0 → "Expires today", -3 → "Overdue by 3 days". */
function daysLeftText(days) {
  days = Number(days);
  if (days > 1) return `${days} days left`;
  if (days === 1) return "1 day left";
  if (days === 0) return "Expires today";
  const n = Math.abs(days);
  return `Overdue by ${n} day${n === 1 ? "" : "s"}`;
}

/** Tailwind badge classes for a signed daysLeft (green → amber → red → dark red). */
function daysLeftBadgeClass(days) {
  days = Number(days);
  if (days < -30) return "bg-[#7F0000] text-white";      // Maximum  30+ days overdue
  if (days < -14) return "bg-[#DC2626] text-white";      // Critical 15–30
  if (days < -7)  return "bg-[#EF4444] text-white";      // High     8–14
  if (days < 0)   return "bg-[#FCA5A5] text-[#7F1D1D]";  // Moderate 1–7
  if (days <= 3)  return "bg-orange-100 text-orange-700"; // about to expire
  if (days <= 7)  return "bg-amber-100 text-amber-700";
  return "bg-gray-100 text-gray-600";                    // still active — no flag colour
}

/** Severity word for an overdue count (null when not overdue). */
function overdueSeverity(days) {
  days = Number(days);
  if (days < -30) return "Maximum";
  if (days < -14) return "Critical";
  if (days < -7) return "High";
  if (days < 0) return "Moderate";
  return null;
}

/** Left-border / row tint for a signed daysLeft (same colours as the badge, used for row colour coding). */
function daysRowClass(days) {
  days = Number(days);
  if (days < -30) return "border-l-4 border-[#7F0000] bg-red-50/70";
  if (days < -14) return "border-l-4 border-[#DC2626] bg-red-50/50";
  if (days < -7)  return "border-l-4 border-[#EF4444] bg-red-50/30";
  if (days < 0)   return "border-l-4 border-[#FCA5A5]";
  if (days <= 3)  return "border-l-4 border-orange-400";
  if (days <= 7)  return "border-l-4 border-amber-400";
  return "border-l-4 border-transparent";
}

/** Small colour legend explaining the badges / row colours. */
function daysLegendHtml() {
  const dot = (hex, label) => `<span class="inline-flex items-center gap-1.5"><span class="inline-block h-3 w-3 rounded-sm" style="background:${hex}"></span>${label}</span>`;
  return `<div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-gray-600"><b>Overdue severity:</b>`
    + dot("#FCA5A5", "Moderate · 1–7 days") + dot("#EF4444", "High · 8–14 days") + dot("#DC2626", "Critical · 15–30 days") + dot("#7F0000", "Maximum · 30+ days")
    + `<span class="text-gray-400">|</span>` + dot("#FDBA74", "Expiring in 1–3 days") + dot("#FCD34D", "4–7 days") + `</div>`;
}

/** Rupees, Indian grouping: 1500 → "₹1,500". */
function rupee(n) { return "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN"); }

/** Short date like "5 Oct 2026". */
function fmtShortDate(v) {
  if (!v) return "–";
  const d = new Date(String(v).replace(" ", "T"));
  return isNaN(d) ? "–" : d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

/** "Fee ₹800/mo · Paid ₹1,600 · Due ₹800" as a small 3-line block (Due red when owing, green when clear). */
function feePaidDueHtml(fee, paid, due, extraDays, ifLeft, gross, credit) {
  const dueCls = Number(due) > 0 ? "text-red-600" : "text-emerald-600";
  const n = Number(extraDays) || 0, g = Number(gross) || 0, c = Number(credit) || 0;
  // Worked example: 21 days × ₹8.33 (₹250 ÷ 30) = ₹175 − ₹50 advance = ₹125
  const rate = n > 0 ? g / n : 0;
  const extra = n > 0 && g > 0
    ? `<div class="mt-1 rounded bg-amber-50 px-1.5 py-1 text-[11px] leading-4 text-amber-900" title="Day-wise: monthly fee ÷ days in that month × extra days">
        <div class="font-semibold">If left today:</div>
        <div>${n} day${n === 1 ? "" : "s"} × ₹${rate.toFixed(2)} (${rupee(fee)} ÷ ${Math.round(Number(fee) / rate) || 30}) = <b>${rupee(g)}</b></div>
        ${c > 0 ? `<div>− advance already paid ${rupee(c)}</div>` : ""}
        <div class="font-bold">➜ Pay ${rupee(ifLeft)}</div>
      </div>` : "";
  return `<div class="whitespace-nowrap text-xs leading-5">
    <div><span class="text-gray-400">Fee</span> <b class="text-gray-700">${rupee(fee)}</b><span class="text-gray-400">/mo</span></div>
    <div><span class="text-gray-400">Paid</span> <b class="text-emerald-700">${rupee(paid)}</b></div>
    <div><span class="text-gray-400">Due</span> <b class="${dueCls}">${Number(due) > 0 ? rupee(due) : "Nil"}</b>${c > 0 && Number(due) > 0 ? ` <span class="text-[10px] text-gray-400">(after ${rupee(c)} advance)</span>` : ""}</div>${extra}
  </div>`;
}

/** Round photo, or an initial letter when the student has no photo. */
function avatarHtml(user, size) {
  const px = size || 40;
  const name = String((user && user.firstName) || "?");
  const letter = name.charAt(0).toUpperCase().replace(/[&<>"']/g, "?");
  const st = `width:${px}px;height:${px}px;min-width:${px}px`;
  const fallback = `<span style="${st}" class="grid place-items-center rounded-full bg-blue-100 text-sm font-bold text-blue-700">${letter}</span>`;
  const url = user && user.profilePhotoUrl;
  if (!url) return fallback;
  return `<span class="relative inline-block" style="${st}">${fallback.replace('class="grid', 'class="absolute inset-0 grid')}<img src="${String(url).replace(/"/g, "&quot;")}" alt="" loading="lazy" style="${st}" class="relative rounded-full border border-gray-200 bg-white object-cover" onerror="this.remove()" /></span>`;
}


/** <span> badge showing days left / overdue. */
function daysLeftBadgeHtml(days) {
  return `<span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${daysLeftBadgeClass(days)}">${daysLeftText(days)}</span>${overdueSeverity(days) ? `<div class="mt-0.5 text-[10px] font-bold uppercase tracking-wide" style="color:${Number(days) < -30 ? "#7F0000" : Number(days) < -14 ? "#DC2626" : Number(days) < -7 ? "#EF4444" : "#B91C1C"}">${overdueSeverity(days)}</div>` : ""}`;
}

/** Date like "Mon, 5 Oct 2026" from a "YYYY-MM-DD HH:MM:SS" or ISO string. */
function fmtLongDate(v) {
  if (!v) return "";
  const d = new Date(String(v).replace(" ", "T"));
  return isNaN(d) ? "" : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

/** Greeting that matches the current time in IST. */
function timeGreeting() {
  const h = Number(new Date().toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" })) % 24;
  if (h < 5) return "Hello";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Hello";
}

/** Message "tones" the admin can pick from. "auto" chooses by days left. */
const RENEWAL_TONES = [
  ["auto", "🤖 Auto (best for today)"],
  ["gentle", "🙂 Friendly reminder"],
  ["urgent", "⏰ Expiring in 1–3 days"],
  ["today", "🔔 Expires today"],
  ["overdue", "⚠️ Just expired"],
  ["final", "🚨 Final notice"],
  ["thanks", "🙏 Thank you for renewing"],
];

/** Picks the tone that fits the number of days left (negative = overdue). */
function autoRenewalTone(days) {
  days = Number(days);
  if (days >= 4) return "gentle";
  if (days >= 1) return "urgent";
  if (days === 0) return "today";
  if (days >= -7) return "overdue";
  return "final";
}

/**
 * WhatsApp renewal / due message. d = { name, libraryName, daysLeft, expiryDate, seat }.
 * tone = one of RENEWAL_TONES keys (default "auto" → decided by daysLeft and the
 * current time of day, so the wording, greeting, and urgency always match).
 */
function buildRenewalMessage(d, tone) {
  const days = Number(d.daysLeft);
  if (!tone || tone === "auto") tone = autoRenewalTone(days);
  const lib = d.libraryName || "our library";
  const n = Math.abs(days);
  const dayWord = n === 1 ? "day" : "days";
  const until = d.expiryDate ? ` (valid till *${d.expiryDate}*)` : "";
  const sig = `— Team *${d.libraryName || "Study Space"}*`;
  const L = [`${timeGreeting()} ${d.name}, 👋`, ""];

  if (tone === "thanks") {
    L.push(`🙏 Thank you for renewing your membership at *${lib}*!`);
    if (d.expiryDate) L.push(`✅ You're all set — now valid till *${d.expiryDate}*.`);
    if (d.seat) L.push(`💺 Your seat *#${d.seat}* stays yours.`);
    L.push("", "Keep up the great study routine! 📚✨", sig);
    return L.join("\n");
  }

  if (tone === "gentle") {
    L.push(`⏳ A friendly heads-up: your membership at *${lib}* has *${n} ${dayWord}* left${until}.`);
    if (d.seat) L.push(`💺 Seat *#${d.seat}* is reserved for you until then.`);
    L.push("", "Renew a little early so your study routine continues without a break — seats fill up fast! 📚");
  } else if (tone === "urgent") {
    L.push(`⏰ Your membership at *${lib}* ${days === 1 ? "expires *tomorrow*" : `ends in just *${n} days*`}${until}.`);
    if (d.seat) L.push(`💺 Please renew soon to keep seat *#${d.seat}*.`);
    L.push("", "Renew at the desk (cash / UPI) or reply here and we'll help you right away. 📚");
  } else if (tone === "today") {
    L.push(`🔔 Your membership at *${lib}* *expires today*${until}.`);
    if (d.seat) L.push(`💺 Renew today to keep seat *#${d.seat}* without any gap.`);
    L.push("", "Please renew *today* at the desk (cash / UPI), or reply here and we'll help you. 🙏");
  } else if (tone === "overdue") {
    const ago = days === 0 ? "today" : `${n} ${dayWord} ago`;
    L.push(`⚠️ Your membership at *${lib}* expired *${ago}*${until}.`);
    if (d.seat) L.push(`💺 Seat *#${d.seat}* is on hold for you for a few more days.`);
    L.push("", "Please renew *as soon as possible* to get your seat and routine back on track. 📚");
  } else { // final
    L.push(`🚨 *Final reminder:* your membership at *${lib}* expired *${n} ${dayWord} ago*${until}.`);
    if (d.seat) L.push(`💺 Seat *#${d.seat}* may be given to another student if it isn't renewed now.`);
    L.push("", "Please renew *immediately* or reply to let us know if you'd like to stop — we're happy to help either way. 🙏");
  }
  if (tone === "gentle" || tone === "overdue") L.push("", "Reply here or visit the desk to renew. 🙏");
  L.push("", sig);
  return L.join("\n");
}

/* Red count of unread admission requests on the nav icon. */
let joinWatch = null;
async function refreshJoinBadge() {
  const link = document.querySelector('.ds-top-nav a[href="/admin/join-requests.html"]');
  if (!link || document.hidden) return;
  try {
    const n = (await api("/admin/join-requests/unread-count")).data.unread;
    let b = link.querySelector("[data-jr-badge]");
    if (!b) {
      b = document.createElement("span"); b.dataset.jrBadge = "";
      b.className = "rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white";
      link.querySelector(".ic").appendChild(b);
    }
    b.textContent = n > 99 ? "99+" : n;
    b.classList.toggle("hidden", !n);
  } catch (e) { /* no permission or offline: no badge */ }
}
function watchJoinRequests(user) {
  if (user && user.role !== "admin" && !(user.permissions || []).includes("students")) return;
  refreshJoinBadge();
  if (!joinWatch) joinWatch = setInterval(refreshJoinBadge, 30000);
}
