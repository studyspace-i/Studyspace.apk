/* Study Space — small helpers shared by the new pages (needs main.js for api()/toast fallbacks). */
(function () {
  "use strict";
  var SS = {};
  SS.$ = function (id) { return document.getElementById(id); };
  SS.esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  SS.toast = function (msg, type) {
    var root = document.querySelector(".ss-toast");
    if (!root) { root = document.createElement("div"); root.className = "ss-toast"; root.setAttribute("role", "status"); document.body.appendChild(root); }
    var d = document.createElement("div"); d.className = type === "error" ? "e" : type === "ok" ? "s" : ""; d.textContent = msg; root.appendChild(d);
    setTimeout(function () { d.style.opacity = "0"; d.style.transition = "opacity .3s"; setTimeout(function () { d.remove(); }, 320); }, 3600);
  };
  /** show / clear a red message under a .field */
  SS.err = function (field, msg) {
    if (!field) return;
    var m = field.querySelector(".errmsg");
    if (!m) { m = document.createElement("p"); m.className = "errmsg"; field.appendChild(m); }
    m.textContent = msg || ""; field.classList.toggle("err", !!msg);
  };
  SS.loading = function (btn, on) {
    if (!btn) return;
    btn.disabled = !!on; btn.classList.toggle("loading", !!on);
    if (!btn.querySelector(".spin")) { var s = document.createElement("span"); s.className = "spin"; btn.insertBefore(s, btn.firstChild); }
  };
  SS.digits = function (s) { return String(s || "").replace(/\D+/g, ""); };
  SS.mobile = function (s) { var d = SS.digits(s); if (d.length === 12 && d.indexOf("91") === 0) d = d.slice(2); if (d.length === 11 && d[0] === "0") d = d.slice(1); return d.slice(0, 10); };
  SS.validMobile = function (s) { return /^[6-9]\d{9}$/.test(SS.mobile(s)); };
  SS.fmtMobile = function (s) { var d = SS.mobile(s); return d.length > 5 ? d.slice(0, 5) + " " + d.slice(5) : d; };
  SS.validEmail = function (s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s); };
  SS.initial = function (s) { s = String(s || "").trim(); return s ? s[0].toUpperCase() : "?"; };
  SS.rupee = function (n) { return "₹" + Number(n || 0).toLocaleString("en-IN"); };
  SS.time12 = function (hhmm) { var p = String(hhmm || "00:00").split(":"), h = +p[0], m = p[1] || "00"; return (h % 12 || 12) + (m === "00" ? "" : ":" + m) + " " + (h < 12 ? "AM" : "PM"); };
  SS.ago = function (iso) {
    var t = new Date(String(iso || "").replace(" ", "T")); if (isNaN(t)) return "";
    var s = Math.max(0, (Date.now() - t.getTime()) / 1000);
    if (s < 90) return "just now"; if (s < 3600) return Math.round(s / 60) + " min ago"; if (s < 86400) return Math.round(s / 3600) + " hours ago";
    var d = Math.round(s / 86400); return d === 1 ? "yesterday" : d + " days ago";
  };
  SS.brand = function (tag) {
    return '<a class="brand" href="/index.html"><span class="brand-mark"><svg width="24" height="24" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="8" height="16" rx="1.6" fill="currentColor"/><rect x="13" y="4" width="8" height="16" rx="1.6" fill="currentColor" opacity=".55"/></svg></span>Study Space' + (tag ? '<span class="brand-tag">' + tag + '</span>' : '') + '</a>';
  };
  SS.pw = function (pw) { return pw.length >= 8 && /[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw); };
  /** show / hide toggle for password inputs: <button data-eye="inputId"> */
  SS.wireEyes = function () {
    document.querySelectorAll("[data-eye]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = SS.$(b.dataset.eye); var show = i.type === "password"; i.type = show ? "text" : "password"; b.textContent = show ? "Hide" : "Show";
      });
    });
  };
  /** if somebody is already signed in, skip the form */
  SS.redirectIfSignedIn = async function () {
    try { var r = await api("/auth/check"); var role = r.data.role; location.replace(role === "admin" || role === "staff" ? "/admin/dashboard.html" : "/student/find.html"); return true; }
    catch (e) { return false; }
  };
  /** Live duplicate check under a field. valid(v) says when the value is complete enough to ask. */
  SS.dupCheck = function (inputId, groupId, field, valid) {
    var input = SS.$(inputId), group = SS.$(groupId), timer, seq = 0;
    var note = document.createElement("p"); note.className = "okmsg"; note.setAttribute("aria-live", "polite");
    group.appendChild(note);
    input.addEventListener("input", function () {
      clearTimeout(timer); var mine = ++seq; note.textContent = ""; group.dataset.taken = ""; SS.err(group, "");
      timer = setTimeout(async function () {
        var v = input.value.trim(); if (!valid(v)) return;
        try {
          var r = await api("/auth/check-availability", { method: "POST", body: { field: field, value: v } });
          if (mine !== seq) return;
          if (r.data.available) note.textContent = "✓ Not registered yet";
          else { group.dataset.taken = r.data.message; SS.err(group, r.data.message); }
        } catch (e) { if (mine === seq && !/too many/i.test(e.message)) SS.err(group, e.message); }
      }, 600);
    });
  };
  window.SS = SS;
})();
