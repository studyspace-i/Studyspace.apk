/* Help Center — searchable guides & FAQs (same knowledge base the Study Buddy assistant uses) + shortcuts to support.
 * HelpCenter.mount(container, "admin" | "student").  All text from the JSON is inserted with textContent. */
(function () {
  "use strict";
  var CATS = { start: "🚀 Getting started", student: "🎓 Students", admin: "🏢 Study center", account: "🔐 Account & support" };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function plain(t) { return String(t).replace(/\*\*([^*]+)\*\*/g, "$1").replace(/\*([^*]+)\*/g, "$1"); }
  function rich(t, parent) {   // **bold** and *italic* only
    String(t).split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).forEach(function (p) {
      if (!p) return;
      if (p.indexOf("**") === 0) parent.appendChild(el("b", "", p.slice(2, -2)));
      else if (p.charAt(0) === "*" && p.length > 2) parent.appendChild(el("i", "", p.slice(1, -1)));
      else parent.appendChild(document.createTextNode(p));
    });
  }
  function norm(s) { return String(s).toLowerCase().replace(/[^a-z0-9\s]/g, " "); }

  window.HelpCenter = {
    mount: function (root, role, account) {
      var contactHref = role === "student" ? "/student/contact.html" : "/admin/contact.html";
      root.textContent = "";
      var hero = el("div", "rounded-2xl p-5 text-white shadow"); hero.style.background = "linear-gradient(135deg,#4338ca,#6366f1 60%,#38bdf8)";
      hero.appendChild(el("h2", "text-xl font-extrabold", "👋 How can we help?"));
      hero.appendChild(el("p", "mt-1 text-sm", "Search guides and answers, ask Study Buddy, or talk to the developer."));
      var search = el("input", "mt-4 w-full rounded-xl border-0 px-4 py-3 text-sm text-slate-900 shadow-inner outline-none"); search.type = "search"; search.placeholder = "🔎  Search — e.g. “renew membership”, “forgot password”, “delete account”"; search.setAttribute("aria-label", "Search help");
      hero.appendChild(search); root.appendChild(hero);

      var quick = el("div", "mt-4 grid gap-3 sm:grid-cols-3");
      function card(icon, title, sub, onClick, href) {
        var c = el(href ? "a" : "button", "rounded-2xl border border-slate-200 bg-white p-4 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md"); if (href) c.href = href; else c.type = "button";
        c.appendChild(el("div", "text-2xl", icon)); c.appendChild(el("div", "mt-1 font-bold text-slate-900", title)); c.appendChild(el("div", "text-xs text-slate-500", sub));
        if (onClick) c.addEventListener("click", onClick); quick.appendChild(c);
      }
      card("🤖", "Ask Study Buddy", "Instant answers about your own account", function () { var b = document.querySelector(".psw-btn"); if (b) b.click(); else alert("Study Buddy is loading — try again in a second."); });
      card("💬", "Talk to the developer", "Live chat, tickets & requests", null, contactHref);
      card("🎫", "Raise a ticket", "Get an ID and follow it to the end", null, contactHref + "?tab=help");
      root.appendChild(quick);

      var chips = el("div", "mt-5 flex flex-wrap gap-2"), list = el("div", "mt-3 grid gap-2"), empty = el("div", "mt-4 rounded-2xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm");
      empty.textContent = "No answer found. Try other words — or ask Study Buddy or the developer 💬"; empty.style.display = "none";
      root.appendChild(chips); root.appendChild(list); root.appendChild(empty);
      // Close center / delete account: sits right after "Account & support" (chip and section).
      var zone = null, zoneLabel = account && account.role === "admin" ? "🗑️ Close center" : "🗑️ Delete account";
      if (account && window.AccountClosure) {
        zone = el("div", "mt-6"); zone.id = "account-closure";
        zone.appendChild(el("h3", "mb-3 text-xs font-extrabold uppercase tracking-wide text-slate-400", account.role === "admin" ? "Center closure" : "Account deletion"));
        root.appendChild(zone); window.AccountClosure.mount(zone, account);
      }
      var foot = el("p", "mt-6 text-center text-xs text-slate-400", "Answers are written for " + (role === "student" ? "students" : "study-center admins") + " · Still stuck? Open the 🤖 assistant at the bottom-right.");
      root.appendChild(foot);

      var all = [], cat = "all";
      function lev(a, b) { var m = [], i, j; for (i = 0; i <= a.length; i++) m[i] = [i]; for (j = 0; j <= b.length; j++) m[0][j] = j;
        for (i = 1; i <= a.length; i++) for (j = 1; j <= b.length; j++) m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return m[a.length][b.length]; }
      function wordHit(w, hay, toks) {      // exact / prefix / typo-tolerant match
        if (hay.indexOf(w) >= 0) return true;
        if (w.length > 4 && hay.indexOf(w.slice(0, -1)) >= 0) return true;
        var max = w.length >= 8 ? 2 : w.length >= 5 ? 1 : 0; if (!max) return false;
        for (var i = 0; i < toks.length; i++) { var t = toks[i]; if (Math.abs(t.length - w.length) <= max && lev(w, t) <= max) return true; }
        return false;
      }
      function render() {
        var q = norm(search.value).trim().split(/\s+/).filter(Boolean), rows = [];
        list.textContent = "";
        all.forEach(function (f) {
          if (cat === "closure" || (cat !== "all" && f.cat !== cat)) return;
          var hay = norm(f.q + " " + f.a + " " + f.k.join(" ")), toks = hay.split(/\s+/).filter(Boolean), score = 0;
          if (q.length) { q.forEach(function (w) { if (wordHit(w, hay, toks)) score++; }); if (score < Math.max(1, Math.ceil(q.length / 2))) return; }
          rows.push({ f: f, score: score });
        });
        if (q.length) rows.sort(function (a, b) { return b.score - a.score; });
        var shown = rows.length;
        rows.forEach(function (r) {
          var f = r.f;
          var d = el("details", "group rounded-2xl border border-slate-200 bg-white shadow-sm open:border-indigo-300 open:shadow-md");
          var s = el("summary", "flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-semibold text-slate-900");
          s.appendChild(el("span", "", f.q)); s.appendChild(el("span", "text-slate-400 transition group-open:rotate-45", "＋")); d.appendChild(s);
          var b = el("div", "px-4 pb-4 text-sm leading-relaxed text-slate-600"); var p = el("p"); rich(f.a, p); b.appendChild(p);
          var fb = el("div", "mt-3 flex items-center gap-2 text-xs text-slate-400"); fb.appendChild(document.createTextNode("Was this helpful?"));
          ["👍", "👎"].forEach(function (e, i) { var x = el("button", "rounded-md px-2 py-1 hover:bg-slate-100", e); x.type = "button"; x.addEventListener("click", function () { fb.textContent = i === 0 ? "Thanks! 💜" : "Sorry about that — ask Study Buddy or the developer 🙏"; }); fb.appendChild(x); });
          b.appendChild(fb); d.appendChild(b); list.appendChild(d);
        });
        var zoneHit = !q.length || q.some(function (w) { return /^(delet|clos|remov|cancel|danger|deactivat)/.test(w); });
        var zoneOn = !!zone && (cat === "closure" || ((cat === "all" || cat === "account") && zoneHit));
        if (zone) zone.style.display = zoneOn ? "" : "none";
        empty.style.display = shown || cat === "closure" || (q.length && zoneOn) ? "none" : "";
      }
      function drawChips() {
        chips.textContent = "";
        [["all", "✨ All"]].concat(Object.keys(CATS).map(function (k) { return [k, CATS[k]]; }), zone ? [["closure", zoneLabel]] : []).forEach(function (c) {
          if (c[0] !== "all" && c[0] !== "closure" && !all.some(function (f) { return f.cat === c[0]; })) return;
          var b = el("button", "rounded-full border px-3 py-1.5 text-xs font-bold " + (cat === c[0] ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"), c[1]); b.type = "button";
          b.addEventListener("click", function () { cat = c[0]; if (cat === "closure") search.value = ""; drawChips(); render(); }); chips.appendChild(b);
        });
      }
      search.addEventListener("input", function () { if (cat === "closure") { cat = "all"; drawChips(); } render(); });
      fetch("/assets/help-data.json?v=3", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (data) {
        var want = role === "student" ? "student" : "admin";
        all = data.filter(function (f) { return f.roles.indexOf(want) >= 0; }); drawChips(); render();
      }).catch(function () { list.appendChild(el("div", "rounded-2xl bg-white p-6 text-center text-sm text-slate-500", "Could not load the help articles. Please refresh.")); });
    },
  };
})();
