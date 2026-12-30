/* Study Space — "app feel" for every page shown inside the app (runs in each page, after child.js).
 *   1. Loading placeholders ("Loading…") turn into shimmering skeleton rows automatically.
 *   2. Cards glide in one after another as they appear (staggered), once.
 *   3. Soft touch feedback (press + tiny ripple) and a light vibration on buttons.
 *   4. A thin colour bar at the top while the page talks to the server.
 *   5. Big numbers (students, seats, amounts) count up instead of popping in.
 * Everything is switched off by "Reduce motion" on the phone or by Settings → Animations.
 */
(function () {
  "use strict";
  if (window.__ssFeel) return; window.__ssFeel = true;
  var de = document.documentElement, LS = null;
  try { LS = window.localStorage; } catch (e) {}
  var off = false;
  try { off = (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) || (LS && LS.getItem("ss_anim") === "0"); } catch (e) {}
  var haptics = true; try { haptics = !(LS && LS.getItem("ss_haptics") === "0"); } catch (e) {}
  de.classList.add("feel"); if (off) de.classList.add("feel-off");
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var el = function (t, c, h) { var e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };

  /* ---------- 4. network progress bar ---------- */
  var bar, pend = 0, hideT = 0;
  function ensureBar() { if (bar || !document.body) return; bar = el("div", "ss-bar", "<i></i>"); document.body.appendChild(bar); }
  function netStart() { pend++; ensureBar(); if (!bar) return; clearTimeout(hideT); bar.className = "ss-bar on"; }
  function netEnd() { pend = Math.max(0, pend - 1); if (pend || !bar) return; bar.classList.add("done"); hideT = setTimeout(function () { bar.className = "ss-bar"; }, 380); }
  try {
    var f0 = window.fetch;
    if (f0) window.fetch = function () {
      var p = f0.apply(this, arguments), u = arguments[0];
      if (typeof u === "string" && u.indexOf("/api/") === 0) { netStart(); p.then(netEnd, netEnd); }
      return p;
    };
  } catch (e) {}

  /* ---------- 1. auto skeletons ---------- */
  var LOADING = /^\s*(loading|please wait|fetching|searching)[\s.…]*$/i;
  function rowsHtml(n, cols) {
    var o = "", i; for (i = 0; i < n; i++) o += '<div class="ssk-row"><i class="ssk ssk-c"></i><div class="ssk-col"><i class="ssk" style="width:' + (48 + (i * 13) % 34) + '%;height:12px"></i><i class="ssk" style="width:' + (66 + (i * 7) % 24) + '%;height:9px;margin-top:8px"></i></div><i class="ssk ssk-p"></i></div>';
    return o;
  }
  function skeletonize(node) {
    if (off) return;
    var list = node.querySelectorAll ? node.querySelectorAll("td,th,p,div,span,li,small") : [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e.children.length || e.__sk || !e.textContent || e.textContent.length > 30 || !LOADING.test(e.textContent)) continue;
      e.__sk = 1;
      if (e.tagName === "TD" || e.tagName === "TH") {
        var tr = e.parentNode, tb = tr && tr.parentNode; if (!tb) continue;
        var span = e.colSpan || tr.children.length || 1;
        e.innerHTML = '<div class="ssk-wrap">' + rowsHtml(5) + "</div>"; e.style.padding = "8px 0";
        continue;
      }
      var cs; try { cs = getComputedStyle(e); } catch (x) { continue; }
      if (cs.display === "inline") continue;
      e.innerHTML = '<div class="ssk-wrap">' + rowsHtml(3) + "</div>";
    }
  }

  /* ---------- 2. staggered reveal ---------- */
  var CARD = ".rounded-xl,.rounded-2xl,.rounded-3xl,.card,.dx-tile,.ss-card,.glass-card,main > section,main > div,[class*='shadow-sm']";
  var io = null, batch = 0, batchT = 0;
  function eligible(e) {
    if (e.__rv || e.closest(".ss-rv") && e.closest(".ss-rv") !== e) return false;
    if (e.closest("table,thead,tbody,[role=dialog],.fixed,.modal,.sheet,.overlay,.mask,#dashboard-nav,nav,.ssk-wrap")) return false;
    var r = e.getBoundingClientRect(); return r.height > 36 && r.width > 90;
  }
  function watchCards(root) {
    if (off || !("IntersectionObserver" in window)) return;
    if (!io) io = new IntersectionObserver(function (ents) {
      var k = 0;
      ents.forEach(function (en) {
        if (!en.isIntersecting) return; io.unobserve(en.target);
        en.target.style.setProperty("--d", Math.min(k++, 7) * 55 + "ms"); en.target.classList.add("ss-in");
      });
    }, { threshold: 0.06, rootMargin: "0px 0px -4% 0px" });
    var list = (root.querySelectorAll ? root.querySelectorAll(CARD) : []);
    for (var i = 0; i < list.length; i++) {
      var e = list[i]; if (e.__rv) continue;
      var inside = false; for (var p = e.parentNode; p && p !== document.body; p = p.parentNode) if (p.__rv) { inside = true; break; }
      if (inside || !eligible(e)) continue;
      e.__rv = 1; e.classList.add("ss-rv"); io.observe(e);
    }
    // safety: nothing may stay invisible
    clearTimeout(batchT); batchT = setTimeout(function () { document.querySelectorAll(".ss-rv:not(.ss-in)").forEach(function (n) { var r = n.getBoundingClientRect(); if (r.top < innerHeight * 1.2 && r.bottom > -50) { n.classList.add("ss-in"); } }); }, 2600);
  }

  /* ---------- 5. count-up numbers ---------- */
  var NUM = "[id^='stat'],[id*='count'],[id*='total'],.stat-num,.dx-n,[data-count],.text-3xl,.text-4xl";
  function countUp(e, to) {
    if (off || e.__cu === to) return; e.__cu = to;
    var from = 0, t0 = performance.now(), dur = Math.min(900, 350 + to * 8), pre = e.dataset.cuPre || "", suf = e.dataset.cuSuf || "";
    e.__busy = 1;
    (function step(t) {
      var k = Math.min(1, (t - t0) / dur), v = Math.round(from + (to - from) * (1 - Math.pow(1 - k, 3)));
      e.textContent = pre + v.toLocaleString("en-IN") + suf;
      if (k < 1) requestAnimationFrame(step); else { e.textContent = pre + to.toLocaleString("en-IN") + suf; setTimeout(function () { e.__busy = 0; }, 30); }
    })(t0);
  }
  function scanNumbers(root) {
    if (off || !root.querySelectorAll) return;
    root.querySelectorAll(NUM).forEach(function (e) {
      if (e.children.length || e.__busy) return;
      var m = /^\s*(₹?)\s*([\d,]{1,9})\s*$/.exec(e.textContent || ""); if (!m) return;
      var n = parseInt(m[2].replace(/,/g, ""), 10); if (!(n > 0) || n > 9999999 || (!m[1] && n >= 1990 && n <= 2100)) return;   // not a year
      e.dataset.cuPre = m[1] || ""; countUp(e, n);
    });
  }

  /* ---------- 3. touch feedback ---------- */
  var BTN = "button,a[href],[role=button],.btn,.dx-tile,label.cursor-pointer,summary";
  document.addEventListener("pointerdown", function (ev) {
    if (off && !haptics) return;
    var t = ev.target.closest && ev.target.closest(BTN); if (!t || t.disabled) return;
    if (haptics) { try { if (navigator.vibrate && !t.closest("input,textarea")) navigator.vibrate(7); } catch (e) {} }
    if (off || !document.body) return;
    var d = el("i", "ss-touch"); d.style.left = ev.clientX + "px"; d.style.top = ev.clientY + "px";
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 520);
  }, { passive: true, capture: true });

  /* ---------- keep everything in step with the page's own rendering ---------- */
  var q = 0;
  function pass(root) { skeletonize(root); watchCards(root); scanNumbers(root); }
  function boot() {
    ensureBar(); pass(document.body || document);
    try {
      new MutationObserver(function (ms) {
        if (q) return; q = setTimeout(function () { q = 0; pass(document.body); }, 90);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    } catch (e) {}
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
