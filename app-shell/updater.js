/* Study Space in-app updater.
   Looks at the latest GitHub Release, compares its tag (v2.5.2) with APP_CONFIG.VERSION,
   and if it is newer shows an "Update available" popup. Tapping Update opens the APK download
   in the phone's browser/download manager; the user taps the downloaded file and Install. */
(function () {
  "use strict";
  var CFG = window.APP_CONFIG || {};
  var N = window.Native || {};
  var OWNER = CFG.UPDATE_REPO_OWNER || "studyspace-i";
  var REPO = CFG.UPDATE_REPO_NAME || "Studyspace.apk";
  var CURRENT = CFG.VERSION || "0.0.0";
  var KEY = "ss_update_last_check", SKIP = "ss_update_skip";
  var DAY = 24 * 3600 * 1000, MIN_GAP = 30 * 60 * 1000;
  var info = null, busy = false;

  function cmp(a, b) {
    var x = String(a).replace(/^v/i, "").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    var y = String(b).replace(/^v/i, "").split(".").map(function (n) { return parseInt(n, 10) || 0; });
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
    return 0;
  }
  function esc(s) { return String(s || "").replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

  function toast(t) {
    var e = document.createElement("div");
    e.textContent = t;
    e.style.cssText = "position:fixed;left:50%;bottom:130px;transform:translateX(-50%);padding:10px 18px;border-radius:18px;background:#0f172aef;color:#fff;font:600 13px system-ui,sans-serif;z-index:100000";
    document.body.appendChild(e); setTimeout(function () { e.remove(); }, 2400);
  }

  function fetchLatest() {
    return fetch("https://api.github.com/repos/" + OWNER + "/" + REPO + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  }

  // The website itself says which app version is newest / the lowest still allowed (set in config.php on the server)
  function fetchServer() {
    var c = window.AppCore;
    if (!c || !c.fetch) return Promise.resolve(null);
    return c.fetch("/api/app/config", {}).then(function (r) { return r.json(); }).then(function (j) { return j && j.success && j.data ? j.data.version || null : null; }).catch(function () { return null; });
  }

  function check(manual) {
    if (busy) return Promise.resolve({ update: false });
    if (!manual && Date.now() - parseInt(get(KEY) || "0", 10) < MIN_GAP) return Promise.resolve({ update: false });
    busy = true; set(KEY, String(Date.now()));
    return Promise.all([fetchLatest().catch(function () { return null; }), fetchServer()]).then(function (res) {
      busy = false;
      var rel = res[0], sv = res[1] || {};
      if (!rel && !sv.latest && !sv.min) throw new Error("offline");
      var apk = rel ? (rel.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0] : null;
      var ghVer = rel ? String(rel.tag_name || "").replace(/^v/i, "") : "";
      // newest version = the highest of GitHub's latest release and the server's "latest"
      var ver = ghVer, url = apk ? apk.browser_download_url : "", size = apk ? apk.size : 0;
      if (sv.latest && (!ver || cmp(sv.latest, ver) > 0)) { ver = String(sv.latest); size = 0; }
      if (sv.apkUrl && (!url || cmp(ver, ghVer || "0") !== 0 || !apk)) url = sv.apkUrl;
      var mustMin = sv.min && cmp(sv.min, CURRENT) > 0;
      if (!ver || (cmp(ver, CURRENT) <= 0 && !mustMin)) { info = null; try { localStorage.removeItem("ss_update_info"); } catch (e) {} return { update: false }; }
      if (mustMin && cmp(ver, sv.min) < 0) ver = String(sv.min);
      if (!url) { info = null; return { update: false }; }
      var notes = rel ? (rel.body || "") : "", a = ver.split(".").map(Number), b = CURRENT.split(".").map(Number);
      var gap = (a[0] - b[0]) * 100 + (a[1] - b[1]);
      // required when: the server says this version is too old, the release says [force], or the install is 2+ versions behind
      var forced = !!mustMin || /\[(force|required|mandatory)\]/i.test(notes) || gap >= 2;
      if (!notes) { var nw = ((window.AppCore && AppCore.news) || []).filter(function (n) { return n.v === ver; })[0]; if (nw) notes = nw.items.join("\n"); }
      info = { version: ver, url: url, size: size, notes: notes, forced: forced, name: rel ? rel.name || "" : "", date: rel ? rel.published_at || "" : "" };
      set("ss_update_info", JSON.stringify(info));
      announce(info);
      if (forced || manual || get(SKIP) !== ver) showPopup(info);
      return { update: true, info: info };
    }).catch(function (e) { busy = false; return { update: false, error: String(e) }; });
  }

  // one friendly notification per new version (the Inbox also lists it under "App updates")
  function announce(i) {
    if (get("ss_update_notified") === i.version) return;
    set("ss_update_notified", i.version);
    try {
      if (window.AppCore && AppCore.notifyLocal) AppCore.notifyLocal({ id: 900002, title: (i.forced ? "Update needed" : "Update available") + " · Study Space " + i.version, body: i.forced ? "Your app is out of date. Tap to update." : "New features are ready. Tap to see what's new.", path: "/inbox.html" });
      else if (N.LocalNotifications) N.LocalNotifications.schedule({ notifications: [{ id: 900002, title: "Update available · Study Space " + i.version, body: "New features are ready. Tap to see what's new.", channelId: "general", smallIcon: "ic_stat_notify", extra: { path: "/inbox.html" } }] });
    } catch (e) {}
  }

  function openUrl(url) {
    try { if (N.AppLauncher) return N.AppLauncher.openUrl({ url: url }); } catch (e) {}
    try { if (window.AppCore && AppCore.openExternal) return AppCore.openExternal(url); } catch (e) {}
    try { if (N.Browser) return N.Browser.open({ url: url }); } catch (e) {}
    window.open(url, "_blank");
  }

  function bullets(md) {
    var lines = String(md || "").split(/\r?\n/).map(function (l) { return l.replace(/^\s*[-*•]\s*/, "").replace(/^#+\s*/, "").replace(/\[(force|required|mandatory)\]/ig, "").replace(/[*_`]/g, "").trim(); }).filter(Boolean);
    return lines.slice(0, 7);
  }
  function showPopup(i) {
    var old = document.getElementById("ssUpd"); if (old) { if (i.forced) old.remove(); else return; }
    if (!document.getElementById("ssUpdCss")) { var st = document.createElement("style"); st.id = "ssUpdCss"; st.textContent = "@keyframes ssUp{from{opacity:0;transform:translateY(40px) scale(.96)}to{opacity:1;transform:none}}@keyframes ssFade{from{opacity:0}to{opacity:1}}@keyframes ssBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}#ssUpd .b{transition:transform .15s}#ssUpd .b:active{transform:scale(.96)}"; document.head.appendChild(st); }
    var mb = i.size ? " · " + (i.size / 1048576).toFixed(1) + " MB" : "";
    var li = bullets(i.notes).map(function (t) { return '<div style="display:flex;gap:8px;margin-top:7px"><span style="color:#10b981;font-weight:800">✓</span><span>' + esc(t) + '</span></div>'; }).join("");
    var w = document.createElement("div"); w.id = "ssUpd";
    w.style.cssText = "position:fixed;inset:0;background:#0f172acc;z-index:100001;display:flex;align-items:flex-end;justify-content:center;padding:16px;font-family:system-ui,sans-serif;animation:ssFade .25s both;backdrop-filter:blur(4px)";
    w.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:28px;max-width:420px;width:100%;padding:24px 22px 20px;box-shadow:0 30px 80px #0007;animation:ssUp .4s cubic-bezier(.2,.9,.3,1) both;margin-bottom:max(8px,env(safe-area-inset-bottom))">' +
      '<div style="width:62px;height:62px;border-radius:20px;background:linear-gradient(135deg,#4f46e5,#a855f7);display:grid;place-items:center;font-size:30px;animation:ssBob 2.4s ease-in-out infinite;box-shadow:0 12px 24px -10px #4f46e5">' + (i.forced ? "⚠️" : "🚀") + '</div>' +
      '<div style="margin-top:14px;font-size:21px;font-weight:800">' + (i.forced ? "Please update your app" : "A new update is ready") + '</div>' +
      '<div style="margin-top:6px;font-size:13.5px;color:#475569;line-height:1.45">' + (i.forced ? "Your version <b>" + esc(CURRENT) + "</b> is out of date and may stop working properly. " : "") + 'Study Space <b>' + esc(i.version) + '</b>' + mb + (i.forced ? " has the latest features and fixes." : " is available. You have " + esc(CURRENT) + ".") + '</div>' +
      (li ? '<div style="margin-top:12px;padding:12px 14px;border-radius:16px;background:#f8fafc;font-size:13px;color:#334155;max-height:180px;overflow:auto"><div style="font-weight:800;font-size:11px;letter-spacing:.08em;color:#6366f1">WHAT’S NEW</div>' + li + '</div>' : "") +
      '<div style="margin-top:12px;font-size:11.5px;color:#94a3b8">Tap Update, wait for the download, then open the file and tap Install.</div>' +
      '<div style="display:flex;gap:10px;margin-top:16px">' + (i.forced ? "" : '<button class="b" id="ssUpdL" style="flex:1;height:50px;border:0;border-radius:16px;background:#e2e8f0;font-weight:800;font-size:15px;color:#334155">Later</button>') +
      '<button class="b" id="ssUpdG" style="flex:1.4;height:50px;border:0;border-radius:16px;background:linear-gradient(135deg,#4f46e5,#7c3aed);color:#fff;font-weight:800;font-size:15px;box-shadow:0 12px 22px -10px #4f46e5">Update now</button></div></div>';
    document.body.appendChild(w);
    var L = w.querySelector("#ssUpdL"); if (L) L.onclick = function () { set(SKIP, i.version); w.remove(); };
    w.querySelector("#ssUpdG").onclick = function () { if (!i.forced) w.remove(); openUrl(i.url); toast("Downloading… open the file when it finishes"); };
  }

  window.AppUpdater = {
    checkNow: function () { return check(true).then(function (r) { if (!r.update) toast(r.error ? "Could not check for updates" : "You have the latest version"); return r; }); },
    getCurrentVersion: function () { return CURRENT; }
  };

  function start() { try { var s = JSON.parse(get("ss_update_info") || "null"); if (s && s.forced && cmp(s.version, CURRENT) > 0) setTimeout(function () { showPopup(s); }, 2500); } catch (e) {} setTimeout(function () { check(false); setInterval(function () { check(false); }, DAY); }, 8000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  document.addEventListener("visibilitychange", function () { if (!document.hidden) { try { var s = JSON.parse(get("ss_update_info") || "null"); if (s && s.forced && cmp(s.version, CURRENT) > 0) showPopup(s); } catch (e) {} } });
  window.addEventListener("online", function () { setTimeout(function () { check(false); }, 4000); });
})();
