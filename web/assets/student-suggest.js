/* Study Space - smart student search: type a name / phone / card no. / seat and tap a suggestion to open that profile.
   Works on the website and inside the app. Needs main.js (api) and dashboard.js (helpers). */
(function () {
  "use strict";
  var input = document.getElementById("search");
  if (!input || typeof api !== "function") return;
  var host = input.closest(".rounded-xl") || input.parentNode;
  host.style.position = "relative"; host.style.zIndex = "60";
  var box = document.createElement("div");
  box.id = "ssg"; box.style.cssText = "display:none;position:absolute;left:16px;right:16px;top:calc(100% - 10px);z-index:70;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 22px 44px -16px rgba(15,23,42,.45);overflow:hidden";
  host.appendChild(box);
  var st = document.createElement("style");
  st.textContent = "#ssg a{display:flex;align-items:center;gap:10px;padding:10px 12px;border-bottom:1px solid #f1f5f9;text-decoration:none;color:inherit}#ssg a:last-child{border:0}#ssg a:active{background:#eef2ff}#ssg b{display:block;font-size:14px;color:#0f172a;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ssg small{display:block;font-size:11.5px;color:#64748b;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ssg mark{background:#fde68a;border-radius:3px;color:inherit}#ssg .m{flex:1;min-width:0}#ssg .more{padding:9px 12px;font-size:12px;color:#6366f1;font-weight:700;text-align:center;background:#f8fafc}#ssg .ph{width:36px;height:36px;border-radius:50%;background:#e2e8f0;display:grid;place-items:center;flex:none;overflow:hidden}#ssg .ph img{width:100%;height:100%;object-fit:cover}#ssg .pill{flex:none;border-radius:999px;padding:3px 9px;font-size:11px;font-weight:800;white-space:nowrap}";
  document.head.appendChild(st);
  function esc(v) { return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function hl(t, q) { t = String(t == null ? "" : t); var i = t.toLowerCase().indexOf(q); return i < 0 ? esc(t) : esc(t.slice(0, i)) + "<mark>" + esc(t.slice(i, i + q.length)) + "</mark>" + esc(t.slice(i + q.length)); }
  function go(path) { try { if (window.parent && window.parent !== window && window.parent.AppShell) return window.parent.AppShell.go(path); } catch (e) {} location.href = path; }
  var seq = 0, timer = 0;
  function pill(m) {
    if (!m || m.left || m.daysLeft == null) return "";
    var d = Number(m.daysLeft), bg = d < -30 ? "#7f0000" : d < -14 ? "#dc2626" : d < -7 ? "#ef4444" : d < 0 ? "#fca5a5" : d <= 3 ? "#f59e0b" : d <= 7 ? "#fde047" : "#e2e8f0", fg = (d < -7 || (d >= 0 && d <= 3 && false)) ? "#fff" : (d <= 7 ? "#450a0a" : "#334155");
    return '<span class="pill" style="background:' + bg + ";color:" + (d < -7 ? "#fff" : fg) + '">' + (d < 0 ? "Overdue " + (-d) + " d" : d === 0 ? "Today" : d + " d left") + "</span>";
  }
  function show(rows, q) {
    var top = rows.slice(0, 6);
    box.innerHTML = top.length ? top.map(function (s) {
      var u = s.userId || {}, m = s.membership, name = (u.firstName || "") + " " + (u.lastName || "");
      var pic = u.profilePhotoUrl ? '<span class="ph"><img src="' + esc(u.profilePhotoUrl) + '" alt=""></span>' : '<span class="ph">👤</span>';
      try { if (typeof avatarHtml === "function") pic = '<span class="ph">' + avatarHtml(u, 36) + "</span>"; } catch (e) {}
      return '<a href="/admin/student-detail.html?id=' + esc(s._id) + '">' + pic + '<div class="m"><b>' + hl(name.trim(), q) + "</b><small>" + hl(s.libraryCardNumber || "", q) + " · " + (m && m.seatNumber != null ? "Seat #" + hl(m.seatNumber, q) : "No seat") + " · " + hl(u.phone || "", q) + "</small></div>" + pill(m) + "</a>";
    }).join("") + (rows.length > 6 ? '<div class="more">+ ' + (rows.length - 6) + " more in the list below</div>" : "")
      : '<div class="more" style="color:#94a3b8">No student matches “' + esc(input.value.trim()) + "”</div>";
    box.style.display = "block";
  }
  function run() {
    var q = input.value.trim().toLowerCase();
    if (!q) { box.style.display = "none"; return; }
    var my = ++seq;
    api("/admin/students?search=" + encodeURIComponent(q) + "&sortBy=name").then(function (r) {
      if (my !== seq) return;
      show((r.data || []).filter(function (x) { return !x.deleted; }), q);
    }).catch(function () {});
  }
  input.addEventListener("input", function () { clearTimeout(timer); timer = setTimeout(run, 200); });
  input.addEventListener("focus", run);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") { var a = box.querySelector("a"); if (a) { e.preventDefault(); go(a.getAttribute("href")); } } });
  box.addEventListener("click", function (e) { var a = e.target.closest("a[href]"); if (a) { e.preventDefault(); e.stopPropagation(); go(a.getAttribute("href")); } }, true);
  document.addEventListener("click", function (e) { if (!e.target.closest("#ssg") && e.target !== input) box.style.display = "none"; });
})();
