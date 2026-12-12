/* Study Space — Auto-Update Module
   Checks GitHub releases, downloads APK in background, installs via native intent.
   Works entirely within the app — no browser, no manual steps.
*/

(function () {
  "use strict";

  var Core = window.AppCore;
  var N = window.Native;
  var CFG = window.APP_CONFIG;

  var UPDATER = {
    // GitHub repo for releases
    REPO_OWNER: CFG.UPDATE_REPO_OWNER || "studyspace-i",
    REPO_NAME: CFG.UPDATE_REPO_NAME || "Studyspace.apk",
    // Current version from config
    CURRENT_VERSION: CFG.VERSION || "2.5.1",
    // Check interval (24 hours)
    CHECK_INTERVAL_MS: 24 * 60 * 60 * 1000,
    // Min time between checks (1 hour)
    MIN_CHECK_INTERVAL_MS: 60 * 60 * 1000,
    // Download timeout
    DOWNLOAD_TIMEOUT_MS: 5 * 60 * 1000,

    // State
    _checkTimer: null,
    _downloading: false,
    _updateInfo: null,

    // Initialize
    init: function () {
      // Schedule first check after app stabilizes
      setTimeout(function () {
        UPDATER.scheduleNextCheck();
        UPDATER.checkNow(true); // Silent first check
      }, 10000);

      // Listen for online events
      window.addEventListener("ss:online", function () {
        setTimeout(function () { UPDATER.checkNow(true); }, 5000);
      });

      // Expose for settings page
      Core.updater = UPDATER.publicAPI();
    },

    // Schedule next periodic check
    scheduleNextCheck: function () {
      if (UPDATER._checkTimer) clearTimeout(UPDATER._checkTimer);
      UPDATER._checkTimer = setTimeout(function () {
        UPDATER.checkNow(true);
        UPDATER.scheduleNextCheck();
      }, UPDATER.CHECK_INTERVAL_MS);
    },

    // Main check function
    checkNow: function (silent) {
      if (UPDATER._downloading) return Promise.resolve({ checking: false, reason: "downloading" });

      var lastCheck = parseInt(Core.LS.get("ss_update_last_check", "0"), 10);
      var now = Date.now();
      if (silent && now - lastCheck < UPDATER.MIN_CHECK_INTERVAL_MS) {
        return Promise.resolve({ checking: false, reason: "rate-limited" });
      }

      Core.LS.set("ss_update_last_check", String(now));

      return UPDATER._fetchLatestRelease()
        .then(function (release) {
          if (!release) return { checking: true, update: false, reason: "no-release" };

          var latestVersion = release.tag_name.replace(/^v/, "");
          var hasUpdate = UPDATER._compareVersions(latestVersion, UPDATER.CURRENT_VERSION) > 0;

          UPDATER._updateInfo = hasUpdate ? {
            version: latestVersion,
            name: release.name || "Study Space " + latestVersion,
            notes: release.body || "",
            url: UPDATER._findApkAsset(release),
            publishedAt: release.published_at,
            size: release.assets ? release.assets.find(function (a) { return a.name.endsWith(".apk"); })?.size : 0
          } : null;

          Core.LS.set("ss_update_info", JSON.stringify(UPDATER._updateInfo || {}));

          if (hasUpdate && !silent) {
            UPDATER._notifyUpdateAvailable(UPDATER._updateInfo);
          }

          return { checking: true, update: hasUpdate, info: UPDATER._updateInfo };
        })
        .catch(function (err) {
          console.warn("Update check failed:", err);
          return { checking: true, update: false, error: String(err) };
        });
    },

    // Fetch latest release from GitHub
    _fetchLatestRelease: function () {
      var url = "https://api.github.com/repos/" + UPDATER.REPO_OWNER + "/" + UPDATER.REPO_NAME + "/releases/latest";
      return fetch(url, {
        headers: { "Accept": "application/vnd.github.v3+json" }
      }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      }).catch(function (err) {
        // Fallback: try releases list
        var listUrl = "https://api.github.com/repos/" + UPDATER.REPO_OWNER + "/" + UPDATER.REPO_NAME + "/releases?per_page=1";
        return fetch(listUrl).then(function (r) { return r.json(); }).then(function (arr) { return arr[0] || null; });
      });
    },

    // Find APK asset in release
    _findApkAsset: function (release) {
      if (!release.assets || !release.assets.length) return null;
      var apk = release.assets.find(function (a) { return a.name.endsWith(".apk"); });
      return apk ? apk.browser_download_url : null;
    },

    // Compare semantic versions
    _compareVersions: function (a, b) {
      var pa = a.split(".").map(function (x) { return parseInt(x, 10) || 0; });
      var pb = b.split(".").map(function (x) { return parseInt(x, 10) || 0; });
      for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
        var na = pa[i] || 0, nb = pb[i] || 0;
        if (na !== nb) return na - nb;
      }
      return 0;
    },

    // Show update notification
    _notifyUpdateAvailable: function (info) {
      var sizeMB = info.size ? (info.size / 1024 / 1024).toFixed(1) + " MB" : "";
      var msg = "Version " + info.version + " is ready (" + sizeMB + "). Tap to update.";
      Core.toast(msg);

      // Also show in-app banner if shell is available
      if (window.AppShell && window.AppShell.showUpdateBanner) {
        window.AppShell.showUpdateBanner(info);
      }
    },

    // Download APK in background
    downloadAndInstall: function (info) {
      info = info || UPDATER._updateInfo;
      if (!info || !info.url) return Promise.reject("No update available");
      if (UPDATER._downloading) return Promise.reject("Already downloading");

      UPDATER._downloading = true;
      Core.toast("Downloading update...");

      return UPDATER._downloadApk(info.url, info.version)
        .then(function (filePath) {
          Core.toast("Download complete. Installing...");
          return UPDATER._installApk(filePath);
        })
        .catch(function (err) {
          UPDATER._downloading = false;
          Core.toast("Update failed: " + err);
          throw err;
        });
    },

    // Download with progress
    _downloadApk: function (url, version) {
      return new Promise(function (resolve, reject) {
        var xhr = new XMLHttpRequest();
        xhr.open("GET", url, true);
        xhr.responseType = "blob";
        xhr.timeout = UPDATER.DOWNLOAD_TIMEOUT_MS;

        xhr.onprogress = function (e) {
          if (e.lengthComputable) {
            var pct = Math.round((e.loaded / e.total) * 100);
            Core.toast("Downloading: " + pct + "%");
          }
        };

        xhr.onload = function () {
          if (xhr.status === 200) {
            var blob = xhr.response;
            var fileName = "StudySpace-" + version + ".apk";
            // Save to Downloads via native bridge
            if (N.Capacitor && N.Capacitor.isNativePlatform()) {
              UPDATER._saveBlobNative(blob, fileName).then(resolve).catch(reject);
            } else {
              // Web fallback: trigger browser download
              var a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = fileName;
              document.body.appendChild(a);
              a.click();
              a.remove();
              resolve("browser-download");
            }
          } else {
            reject("Download failed: HTTP " + xhr.status);
          }
        };

        xhr.onerror = function () { reject("Network error"); };
        xhr.ontimeout = function () { reject("Download timeout"); };

        xhr.send();
      });
    },

    // Save blob via native Filesystem/FileSaver
    _saveBlobNative: function (blob, fileName) {
      return new Promise(function (resolve, reject) {
        try {
          if (N.Filesystem) {
            var reader = new FileReader();
            reader.onload = function () {
              var base64 = reader.result.split(",")[1];
              N.Filesystem.writeFile({
                path: fileName,
                data: base64,
                directory: N.Filesystem.Directory.Downloads,
                recursive: true
              }).then(function (result) {
                resolve(result.uri || "file://" + fileName);
              }).catch(reject);
            };
            reader.readAsDataURL(blob);
          } else if (N.Share) {
            // Fallback: share sheet
            var file = new File([blob], fileName, { type: "application/vnd.android.package-archive" });
            N.Share.share({ files: [file], title: "Install Study Space Update" })
              .then(function () { resolve("shared"); })
              .catch(reject);
          } else {
            reject("No native file save available");
          }
        } catch (e) { reject(e); }
      });
    },

    // Install APK via native intent
    _installApk: function (filePathOrUri) {
      return new Promise(function (resolve, reject) {
        if (!N.Capacitor || !N.Capacitor.isNativePlatform()) {
          UPDATER._downloading = false;
          return resolve("web-download-complete");
        }

        try {
          // Use Android intent to install
          if (N.AppLauncher) {
            N.AppLauncher.openUrl({ url: filePathOrUri })
              .then(function () { UPDATER._downloading = false; resolve("install-intent-sent"); })
              .catch(function (e) { UPDATER._downloading = false; reject(e); });
          } else {
            // Fallback: use custom plugin or direct intent
            UPDATER._installViaIntent(filePathOrUri).then(resolve).catch(reject);
          }
        } catch (e) { UPDATER._downloading = false; reject(e); }
      });
    },

    // Direct Android intent for install
    _installViaIntent: function (fileUri) {
      return new Promise(function (resolve, reject) {
        // This would use a custom Capacitor plugin or the web intent approach
        // For now, trigger the system installer via file:// URI
        window.location.href = fileUri;
        setTimeout(function () { UPDATER._downloading = false; resolve("intent-triggered"); }, 1000);
      });
    },

    // Public API for settings page
    publicAPI: function () {
      return {
        checkNow: function () { return UPDATER.checkNow(false); },
        downloadAndInstall: function () { return UPDATER.downloadAndInstall(); },
        getUpdateInfo: function () { return UPDATER._updateInfo ? Promise.resolve(UPDATER._updateInfo) : UPDATER.checkNow(true).then(function () { return UPDATER._updateInfo; }); },
        isDownloading: function () { return UPDATER._downloading; },
        getCurrentVersion: function () { return UPDATER.CURRENT_VERSION; }
      };
    }
  };

  // Initialize when core is ready
  if (Core && Core.ready) {
    Core.ready.then(UPDATER.init);
  } else {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(UPDATER.init, 100);
    });
  }

  window.AppUpdater = UPDATER;
})();