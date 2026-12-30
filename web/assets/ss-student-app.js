/* Shared top bar + sign-in guard for the student pages (find a library / my requests). */
(function () {
  "use strict";
  window.SSApp = {
    user: null,
    async boot(active) {
      try { await primeCsrf(); } catch (e) {}
      var u;
      try { u = (await api("/auth/check")).data; }
      catch (e) { location.replace("/login.html"); return new Promise(function () {}); }
      if (u.role === "admin" || u.role === "staff") { location.replace("/admin/join-requests.html"); return new Promise(function () {}); }
      this.user = u;
      var S = window.SS, nav = S.$("nav");
      var av = u.profilePhotoUrl ? '<img src="' + S.esc(u.profilePhotoUrl) + '" alt="" onerror="this.remove()" />' : "";
      nav.innerHTML = S.brand().replace('class="brand"', 'class="brand"').replace("Study Space", '<span class="t">Study Space</span>') +
        '<nav class="nav-links" aria-label="Student"><a href="/student/find.html"' + (active === "find" ? ' class="on"' : "") + ">Find a library</a>" +
        '<a href="/student/requests.html"' + (active === "req" ? ' class="on"' : "") + ">My requests</a>" +
        '<a href="' + (u.organizationId ? "/student/dashboard.html" : "/student/account.html") + '"' + (active === "acc" ? ' class="on"' : "") + '>' + (u.organizationId ? "Dashboard" : "My profile") + "</a></nav>" +
        '<div class="nav-r"><button class="linkbtn" id="so" type="button">Sign out</button><a class="nav-av" href="' + (u.organizationId ? "/student/profile.html" : "/student/account.html") + '" title="My profile" aria-label="My profile">' + av + S.esc(S.initial(u.firstName)) + "</a></div>";
      S.$("so").addEventListener("click", async function () { try { await api("/auth/logout", { method: "POST" }); } catch (e) {} try { localStorage.removeItem("dsAuthed"); } catch (e) {} location.href = "/login.html"; });
      return u;
    },
    /** open a modal; returns {el, close} */
    modal(html, wide) {
      var ov = document.createElement("div"); ov.className = "ov" + (document.body.classList.contains("ss") ? "" : " ss ss-green");  // admin pages: give the modal the library theme
      ov.innerHTML = '<div class="md' + (wide ? " wide" : "") + '" role="dialog" aria-modal="true"><button class="x" aria-label="Close" type="button">✕</button>' + html + "</div>";
      document.body.appendChild(ov); document.body.style.overflow = "hidden";
      function close() { ov.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", esc); }
      function esc(e) { if (e.key === "Escape") close(); }
      document.addEventListener("keydown", esc);
      ov.addEventListener("mousedown", function (e) { if (e.target === ov) close(); });
      ov.querySelector(".x").addEventListener("click", close);
      return { el: ov.querySelector(".md"), close: close };
    },
    /** one status model for both sides: which of the 4 tracker steps is reached */
    stage(r) {
      if (r.status === "accepted") return 4;
      if (r.status === "contacted") return 3;
      if (r.seen) return 2;
      return 1;
    },
    label(r) {
      return ({ new: r.seen ? ["Seen by admin", "st-seen"] : ["Waiting", "st-new"], contacted: ["Visit or call", "st-call"], accepted: ["Admitted", "st-ok"], declined: ["Declined", "st-no"], cancelled: ["Cancelled", "st-x"] })[r.status] || [r.status, "st-x"];
    },
  };
})();
