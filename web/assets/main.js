/* Popups removed for good: blocks the old donate / premium / "support us" script even if a cached copy loads. */
window.__dsDonate = true; window.openDonate = function () {};
// Study Space — shared front-end helpers (no build step, no framework).
// Works directly against the PHP backend uploaded at /api on the same domain.

const API_BASE = "/api";

function getCookie(name) {
  const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
  return match ? decodeURIComponent(match[2]) : null;
}

// Every request to the backend (even a plain GET) makes it set a fresh
// csrf_token cookie. Call this once on page load so a POST later on the
// same page always has a token ready.
async function primeCsrf() {
  try {
    // The `_` param guarantees a brand-new URL on every call. Some free
    // hosts run a shared caching layer in front of PHP that ignores
    // Cache-Control/Pragma headers entirely, so headers alone aren't
    // always enough — a unique URL is the one thing no cache can reuse.
    await fetch(`${API_BASE}/health?_=${Date.now()}`, { credentials: "include", cache: "no-store" });
  } catch (e) {
    /* ignore — the first real request will retry anyway */
  }
}

// Thin wrapper around fetch(): sends cookies, attaches CSRF header on
// state-changing requests, and always returns the parsed JSON body
// (throwing an Error with the backend's message on failure).
async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const upper = method.toUpperCase();
  if (["POST", "PUT", "DELETE", "PATCH"].includes(upper)) {
    const csrf = getCookie("csrf_token");
    if (csrf) headers["X-CSRF-Token"] = csrf;
  }

  // Same reasoning as primeCsrf() above: bust any cache — browser, proxy,
  // or host-level — that might ignore our no-store headers. This matters
  // most for GET /auth/check, since a stale response there is exactly
  // what sends a logged-in user to the wrong dashboard (or bounces them
  // to the homepage).
  let url = `${API_BASE}${path}`;
  if (upper === "GET") {
    url += (path.includes("?") ? "&" : "?") + "_=" + Date.now();
  }

  const res = await fetch(url, {
    method: upper,
    headers,
    credentials: "include",
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
  });

  let json;
  try {
    json = await res.json();
  } catch (e) {
    throw new Error("Unexpected server response. Please try again.");
  }

  if (!res.ok || json.success === false) {
    const err = new Error(json.message || "Something went wrong");
    err.payload = json;
    // Platform owner suspended this account / center, or turned on maintenance:
    // show the dedicated page with a clear explanation + the owner's contact details.
    const code = json.errors && json.errors.code;
    if (["ACCOUNT_SUSPENDED", "CENTER_SUSPENDED", "MAINTENANCE", "IP_BLOCKED"].includes(code)) {
      try { sessionStorage.setItem("ssSuspended", JSON.stringify({ ...json.errors, message: json.message })); } catch (e) {}
      const p = location.pathname;
      if (p.startsWith("/admin/") || p.startsWith("/student/") || /\/(login|register)(\.html)?$/.test(p)) {
        location.replace("/suspended.html");
      }
    }
    // Deleted account (30-day window): send the person to the recovery page that explains it and offers the restore.
    if (["ACCOUNT_DELETED_RECOVERABLE", "ACCOUNT_DELETED_LOCKED", "ACCOUNT_DELETED_OWNER"].includes(code)) {
      try { sessionStorage.setItem("ssDeleted", JSON.stringify({ ...json.errors, message: json.message })); } catch (e) {}
      if (/\/(login|register)(\.html)?$/.test(location.pathname)) location.replace("/account-recovery.html");
    }
    throw err;
  }
  return json;
}

// ---------- Tiny toast notifications (no library needed) ----------
function ensureToastRoot() {
  let root = document.getElementById("toast-root");
  if (!root) {
    root = document.createElement("div");
    root.id = "toast-root";
    root.setAttribute("role", "status");
    root.setAttribute("aria-live", "polite");
    root.className = "fixed top-4 left-1/2 z-50 flex -translate-x-1/2 flex-col gap-2";
    document.body.appendChild(root);
  }
  return root;
}

function toast(message, type = "success") {
  let root = document.getElementById("nt-root");
  if (!root) {
    const css = document.createElement("style");
    css.textContent = `#nt-root{position:fixed;inset:auto;right:14px;left:auto;margin:0;padding:0 0 8px;border:0;background:none;overflow:visible;width:min(360px,calc(100vw - 28px));z-index:2147483000;perspective:900px;pointer-events:none}
    .nt{--c:#16a34a;pointer-events:auto;display:flex;gap:12px;align-items:flex-start;position:relative;overflow:hidden;margin-bottom:10px;padding:14px 12px 16px 16px;background:#fff;color:#0f172a;border-left:5px solid var(--c);border-radius:14px;box-shadow:0 12px 32px rgba(15,23,42,.2);transform-origin:right center;animation:nt-open .55s cubic-bezier(.2,.8,.25,1) both}
    .nt.error{--c:#dc2626}.nt.info{--c:#4f46e5}
    .nt>i{flex:none;width:26px;height:26px;border-radius:50%;background:var(--c);color:#fff;display:grid;place-items:center;font-style:normal;font-weight:800}
    .nt>div{flex:1;min-width:0;font-size:14px;line-height:1.45;overflow-wrap:anywhere;white-space:pre-line}.nt b{display:block}
    .nt>button{flex:none;border:0;background:none;font-size:20px;line-height:1;color:#64748b;cursor:pointer}
    .nt>u{position:absolute;left:0;bottom:0;height:3px;width:100%;background:var(--c);transform-origin:left;animation:nt-time linear both}
    .nt:hover>u{animation-play-state:paused}.nt.out{animation:nt-close .45s ease-in both}
    @keyframes nt-open{from{opacity:0;transform:rotateY(-95deg)}to{opacity:1;transform:none}}
    @keyframes nt-close{to{opacity:0;transform:rotateY(-95deg)}}
    @keyframes nt-time{to{transform:scaleX(0)}}
    @media (prefers-reduced-motion:reduce){.nt{animation:none}.nt.out{animation:nt-time .1s;opacity:0}}`;
    document.head.appendChild(css);
    root = document.createElement("div");
    root.id = "nt-root";
    root.setAttribute("aria-live", "polite");
    root.popover = "manual"; // stays above open dialogs
    document.body.appendChild(root);
  }
  const bar = document.querySelector("header, nav");
  root.style.top = Math.max(12, (bar ? Math.min(bar.getBoundingClientRect().bottom, 130) : 0) + 10) + "px";
  root.style.bottom = "auto";
  if (root.showPopover) { if (root.matches(":popover-open")) root.hidePopover(); root.showPopover(); }
  const kind = type === "error" || type === "info" ? type : "success";
  const el = document.createElement("div");
  el.className = "nt " + kind;
  el.innerHTML = `<i>${{ success: "✓", error: "!", info: "i" }[kind]}</i><div><b>${{ success: "Done", error: "Please check", info: "Update" }[kind]}</b><span></span></div><button type="button" aria-label="Close">×</button><u></u>`;
  const text = String(message == null ? "" : message);
  el.querySelector("span").textContent = text;
  const close = () => { el.classList.add("out"); setTimeout(() => el.remove(), 480); };
  const timer = el.querySelector("u");
  // longer messages stay longer; the line at the bottom shows the time left
  timer.style.animationDuration = Math.min(14000, 3000 + text.length * 60 + (kind === "error" ? 1500 : 0)) + "ms";
  timer.addEventListener("animationend", close);
  el.querySelector("button").onclick = close;
  root.appendChild(el);
  while (root.children.length > 4) root.firstChild.remove();
}

// ---------- Shared header behaviour (login state) ----------
async function refreshAuthUI() {
  const loggedOutEls = document.querySelectorAll("[data-auth='out']");
  const loggedInEls = document.querySelectorAll("[data-auth='in']");
  const nameEls = document.querySelectorAll("[data-auth='name']");
  const dashboardLinks = document.querySelectorAll("[data-dashboard-link]");

  try {
    const { data } = await api("/auth/check");
    loggedOutEls.forEach((el) => el.classList.add("hidden"));
    loggedInEls.forEach((el) => el.classList.remove("hidden"));
    document.documentElement.classList.add("ds-authed");
    try { localStorage.setItem("dsAuthed", "1"); } catch (e2) {}
    nameEls.forEach((el) => {
      el.textContent = `${data.firstName} (${data.role})`;
    });
    dashboardLinks.forEach((el) => {
      el.href = (data.role === "admin" || data.role === "staff") ? "/admin/dashboard.html" : (data.organizationId ? "/student/dashboard.html" : "/student/find.html");
    });
    return data;
  } catch (e) {
    loggedOutEls.forEach((el) => el.classList.remove("hidden"));
    loggedInEls.forEach((el) => el.classList.add("hidden"));
    document.documentElement.classList.remove("ds-authed");
    try { localStorage.removeItem("dsAuthed"); } catch (e2) {}
    return null;
  }
}

async function logout() {
  try { localStorage.removeItem("dsAuthed"); } catch (e2) {}
  try {
    await api("/auth/logout", { method: "POST" });
  } catch (e) {
    /* ignore */
  }
  window.location.href = "/index.html";
}

document.addEventListener("DOMContentLoaded", () => {
  if (/^\/(login|register|forgot-password)(\.html)?$/.test(location.pathname) && !/[?&](verify|reset|token)=/.test(location.search)) {
    primeCsrf().then(() => api("/auth/check")).then(({ data }) => { location.replace((data.role === "admin" || data.role === "staff") ? "/admin/dashboard.html" : (data.organizationId ? "/student/dashboard.html" : "/student/find.html")); }).catch(() => {});
  }
  primeCsrf().then(refreshAuthUI);
  document.querySelectorAll("[data-action='logout']").forEach((btn) => {
    btn.addEventListener("click", logout);
  });
});

/* Discourage saving pictures and casual inspecting. Typing boxes keep their normal menu (paste). */
(function () {
  var typing = function (t) { return t && t.closest && t.closest("input, textarea, [contenteditable='true']"); };
  document.addEventListener("contextmenu", function (e) { if (!typing(e.target)) e.preventDefault(); });
  document.addEventListener("dragstart", function (e) { if (e.target.tagName === "IMG" || e.target.tagName === "A") e.preventDefault(); });
  document.addEventListener("keydown", function (e) {
    var k = (e.key || "").toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === "f12" || (mod && (e.shiftKey || e.altKey) && "ijc".indexOf(k) > -1 && k.length === 1) || (mod && (k === "u" || k === "s"))) e.preventDefault();
  });
  var css = document.createElement("style");
  css.textContent = "img{-webkit-user-drag:none;-webkit-touch-callout:none}";
  document.head.appendChild(css);
})();
