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

  function check(manual) {
    if (busy) return Promise.resolve({ update: false });
    if (!manual && Date.now() - parseInt(get(KEY) || "0", 10) < MIN_GAP) return Promise.resolve({ update: false });
    busy = true; set(KEY, String(Date.now()));
    return fetchLatest().then(function (rel) {
      busy = false;
      var apk = (rel.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0];
      var ver = String(rel.tag_name || "").replace(/^v/i, "");
      if (!apk || !ver || cmp(ver, CURRENT) <= 0) { info = null; return { update: false }; }
      info = { version: ver, url: apk.browser_download_url, size: apk.size, notes: rel.body || "" };
      if (manual || get(SKIP) !== ver) showPopup(info);
      return { update: true, info: info };
    }).catch(function (e) { busy = false; return { update: false, error: String(e) }; });
  }

  function openUrl(url) {
    try { if (window.Core && Core.openExternal) return Core.openExternal(url); } catch (e) {}
    try { if (N.AppLauncher) return N.AppLauncher.openUrl({ url: url }); } catch (e) {}
    try { if (N.Browser) return N.Browser.open({ url: url }); } catch (e) {}
    window.open(url, "_blank");
  }

  function showPopup(i) {
    if (document.getElementById("ssUpd")) return;
    var mb = i.size ? " (" + (i.size / 1048576).toFixed(1) + " MB)" : "";
    var notes = esc(i.notes).split("\n").slice(0, 8).join("<br>");
    var w = document.createElement("div"); w.id = "ssUpd";
    w.style.cssText = "position:fixed;inset:0;background:#0f172a99;z-index:100001;display:flex;align-items:center;justify-content:center;padding:24px;font-family:system-ui,sans-serif";
    w.innerHTML = '<div style="background:#fff;color:#0f172a;border-radius:22px;max-width:340px;width:100%;padding:22px;box-shadow:0 20px 60px #0006">' +
      '<div style="font-size:18px;font-weight:800">Update available</div>' +
      '<div style="margin-top:6px;font-size:14px;color:#475569">Study Space <b>' + esc(i.version) + '</b>' + mb + ' is ready. You have ' + esc(CURRENT) + '.</div>' +
      (notes ? '<div style="margin-top:10px;font-size:12.5px;color:#64748b;max-height:120px;overflow:auto">' + notes + '</div>' : "") +
      '<div style="margin-top:14px;font-size:12px;color:#64748b">Tap Update, wait for the download, then open the file and tap Install.</div>' +
      '<div style="display:flex;gap:10px;margin-top:16px"><button id="ssUpdL" style="flex:1;padding:12px;border:0;border-radius:14px;background:#e2e8f0;font-weight:700">Later</button>' +
      '<button id="ssUpdG" style="flex:1;padding:12px;border:0;border-radius:14px;background:#4f46e5;color:#fff;font-weight:700">Update</button></div></div>';
    document.body.appendChild(w);
    w.querySelector("#ssUpdL").onclick = function () { set(SKIP, i.version); w.remove(); };
    w.querySelector("#ssUpdG").onclick = function () { w.remove(); openUrl(i.url); toast("Downloading… open the file when it finishes"); };
  }

  window.AppUpdater = {
    checkNow: function () { return check(true).then(function (r) { if (!r.update) toast(r.error ? "Could not check for updates" : "You have the latest version"); return r; }); },
    getCurrentVersion: function () { return CURRENT; }
  };

  function start() { setTimeout(function () { check(false); setInterval(function () { check(false); }, DAY); }, 8000); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
  window.addEventListener("online", function () { setTimeout(function () { check(false); }, 4000); });
})();
