/* Study Space photo tools (website + app)
 *   PhotoTools.camera(opts) -> Promise<File|null>   live camera (BACK camera first), switch camera button next to the
 *                                                   shutter, flashlight top-right, then the crop / resize editor.
 *   PhotoTools.edit(fileOrBlob, opts) -> Promise<File|null|"retake">   crop / resize editor on its own.
 * Editor: drag any of the 8 handles (4 corners + 4 sides), drag inside to move, aspect presets, rotate, output size.
 * Result is a JPEG named "ss-edited-*.jpg" that fits under opts.maxBytes (default 1 MB). */
(function () {
  "use strict";
  if (window.PhotoTools) return;

  var CSS = [
    ".pt-root{position:fixed;inset:0;z-index:2147483000;background:#05060d;color:#fff;display:flex;flex-direction:column;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;-webkit-user-select:none;user-select:none;touch-action:none}",
    ".pt-root *{box-sizing:border-box}",
    ".pt-top{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px}",
    ".pt-title{font-weight:700;font-size:15px;flex:1;text-align:center;opacity:.95}",
    ".pt-ib{width:44px;height:44px;border-radius:50%;border:0;background:rgba(255,255,255,.14);color:#fff;display:grid;place-items:center;cursor:pointer;flex:none}",
    ".pt-ib:active{transform:scale(.94)}.pt-ib svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}",
    ".pt-ib.on{background:#fbbf24;color:#111}.pt-ib.dim{opacity:.45}",
    ".pt-ib.pt-ok{background:#10b981;width:auto;padding:0 18px;border-radius:22px;font-weight:700;font-size:14px;gap:6px;display:flex;align-items:center}",
    ".pt-stage{flex:1;min-height:0;position:relative;display:flex;align-items:center;justify-content:center;overflow:hidden}",
    ".pt-stage video{width:100%;height:100%;object-fit:cover;background:#000}.pt-stage video.mir{transform:scaleX(-1)}",
    ".pt-msg{position:absolute;left:16px;right:16px;top:12px;background:rgba(0,0,0,.75);padding:10px 12px;border-radius:12px;font-size:13px;text-align:center;z-index:3}",
    ".pt-dock{display:flex;align-items:center;justify-content:center;gap:0;padding:14px 18px calc(18px + env(safe-area-inset-bottom,0px))}",
    ".pt-dock .pt-l,.pt-dock .pt-r{flex:1;display:flex}.pt-dock .pt-l{justify-content:flex-start}.pt-dock .pt-r{justify-content:flex-end}",
    ".pt-shut{width:76px;height:76px;border-radius:50%;border:5px solid #fff;background:transparent;padding:0;position:relative;cursor:pointer;flex:none}",
    ".pt-shut::after{content:'';position:absolute;inset:5px;border-radius:50%;background:#fff;transition:transform .12s}.pt-shut:active::after{transform:scale(.85)}",
    ".pt-ed{position:relative;width:100%;height:100%}",
    ".pt-wrap{position:absolute;background:#000;touch-action:none}",
    ".pt-wrap canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}",
    ".pt-crop{position:absolute;box-shadow:0 0 0 4000px rgba(0,0,0,.62);border:1.5px solid rgba(255,255,255,.95);cursor:move;touch-action:none}",
    ".pt-crop::before,.pt-crop::after{content:'';position:absolute;pointer-events:none;border:0 solid rgba(255,255,255,.35)}",
    ".pt-crop::before{left:33.33%;right:33.33%;top:0;bottom:0;border-left-width:1px;border-right-width:1px}",
    ".pt-crop::after{top:33.33%;bottom:33.33%;left:0;right:0;border-top-width:1px;border-bottom-width:1px}",
    ".pt-h{position:absolute;width:44px;height:44px;touch-action:none;z-index:2}",
    ".pt-h::before{content:'';position:absolute;background:#fff;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.35)}",
    ".pt-h.nw{left:-22px;top:-22px;cursor:nwse-resize}.pt-h.nw::before{left:18px;top:18px;width:20px;height:20px;background:none;border:4px solid #fff;border-right:0;border-bottom:0;border-radius:2px;box-shadow:none}",
    ".pt-h.ne{right:-22px;top:-22px;cursor:nesw-resize}.pt-h.ne::before{right:18px;top:18px;width:20px;height:20px;background:none;border:4px solid #fff;border-left:0;border-bottom:0;border-radius:2px;box-shadow:none}",
    ".pt-h.sw{left:-22px;bottom:-22px;cursor:nesw-resize}.pt-h.sw::before{left:18px;bottom:18px;width:20px;height:20px;background:none;border:4px solid #fff;border-right:0;border-top:0;border-radius:2px;box-shadow:none}",
    ".pt-h.se{right:-22px;bottom:-22px;cursor:nwse-resize}.pt-h.se::before{right:18px;bottom:18px;width:20px;height:20px;background:none;border:4px solid #fff;border-left:0;border-top:0;border-radius:2px;box-shadow:none}",
    ".pt-h.n{left:50%;top:-22px;margin-left:-28px;width:56px;cursor:ns-resize}.pt-h.n::before{left:8px;right:8px;top:19px;height:6px}",
    ".pt-h.s{left:50%;bottom:-22px;margin-left:-28px;width:56px;cursor:ns-resize}.pt-h.s::before{left:8px;right:8px;bottom:19px;height:6px}",
    ".pt-h.w{top:50%;left:-22px;margin-top:-28px;height:56px;cursor:ew-resize}.pt-h.w::before{top:8px;bottom:8px;left:19px;width:6px}",
    ".pt-h.e{top:50%;right:-22px;margin-top:-28px;height:56px;cursor:ew-resize}.pt-h.e::before{top:8px;bottom:8px;right:19px;width:6px}",
    ".pt-bar{padding:10px 12px calc(12px + env(safe-area-inset-bottom,0px));background:#0b0d1a;border-top:1px solid rgba(255,255,255,.08)}",
    ".pt-info{text-align:center;font-size:12px;color:#94a3b8;margin-bottom:8px}",
    ".pt-row{display:flex;gap:8px;overflow-x:auto;padding:2px 0 6px;scrollbar-width:none;align-items:center}.pt-row::-webkit-scrollbar{display:none}",
    ".pt-row .lab{font-size:11px;color:#94a3b8;font-weight:700;text-transform:uppercase;letter-spacing:.04em;flex:none;padding-right:2px}",
    ".pt-chip{flex:none;border:1px solid rgba(255,255,255,.2);background:rgba(255,255,255,.06);color:#fff;border-radius:18px;padding:7px 13px;font-size:13px;font-weight:600;cursor:pointer}",
    ".pt-chip.on{background:#4f46e5;border-color:#4f46e5}",
    ".pt-auto{background:linear-gradient(135deg,#6366f1,#a855f7)!important;border-color:transparent!important;box-shadow:0 8px 16px -8px #6366f1}.pt-badge{position:absolute;left:50%;top:10px;transform:translateX(-50%);z-index:4;padding:6px 14px;border-radius:16px;background:rgba(15,23,42,.82);color:#e0e7ff;font-size:12px;font-weight:700;white-space:nowrap;pointer-events:none;transition:opacity .4s;backdrop-filter:blur(8px)}.pt-badge.off{opacity:0}",
    ".pt-top{background:linear-gradient(#05060d,rgba(5,6,13,0))}.pt-chip svg{width:16px;height:16px;vertical-align:-3px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}"
  ].join("");

  var ICON = {
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    flash: '<svg viewBox="0 0 24 24"><path d="M13 2L4 14h7l-1 8 9-12h-7z"/></svg>',
    flip: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 0 1 15.5-6.2L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16"/><path d="M3 21v-5h5"/></svg>',
    rotL: '<svg viewBox="0 0 24 24"><path d="M3 4v6h6"/><path d="M3.5 10a9 9 0 1 1-1 5"/></svg>',
    rotR: '<svg viewBox="0 0 24 24"><path d="M21 4v6h-6"/><path d="M20.5 10a9 9 0 1 0 1 5"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M4 4v5h5"/></svg>',
    retake: '<svg viewBox="0 0 24 24"><path d="M15 3h6v6"/><path d="M21 3l-8 8"/><path d="M9 21H3v-6"/><path d="M3 21l8-8"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M5 12l5 5L20 7"/></svg>'
  };

  function injectCss() {
    if (document.getElementById("pt-css")) return;
    var s = document.createElement("style"); s.id = "pt-css"; s.textContent = CSS; document.head.appendChild(s);
  }
  function h(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function iconBtn(icon, label, cls) { var b = h("button", "pt-ib " + (cls || ""), ICON[icon]); b.type = "button"; b.setAttribute("aria-label", label); return b; }
  function toast(t) { try { if (window.toast) return window.toast(t, "info"); } catch (e) {} }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ------------------------------------------------------------------ image loading */
  function loadImage(src) {
    if (src && src.width && src.height && src.getContext) return Promise.resolve(src); // already a canvas
    return new Promise(function (res, rej) {
      var blob = src;
      function viaImg() {
        var url = URL.createObjectURL(blob), im = new Image();
        im.onload = function () { res(im); }; im.onerror = function () { rej(new Error("Could not read this image")); };
        im.src = url;
      }
      if (window.createImageBitmap) {
        createImageBitmap(blob, { imageOrientation: "from-image" }).then(res, function () { createImageBitmap(blob).then(res, viaImg); });
      } else viaImg();
    });
  }
  function toCanvas(img, maxSide) {
    var w = img.width || img.naturalWidth, hgt = img.height || img.naturalHeight;
    var k = Math.min(1, maxSide / Math.max(w, hgt));
    var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(hgt * k));
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height); return c;
  }
  function rotateCanvas(src, dir) {
    var c = document.createElement("canvas"); c.width = src.height; c.height = src.width;
    var x = c.getContext("2d"); x.translate(c.width / 2, c.height / 2); x.rotate(dir * Math.PI / 2); x.drawImage(src, -src.width / 2, -src.height / 2); return c;
  }
  function encode(canvas, maxBytes) {
    return new Promise(function (resolve) {
      var q = 0.92, scale = 1;
      (function go() {
        var c = canvas;
        if (scale < 1) { c = document.createElement("canvas"); c.width = Math.round(canvas.width * scale); c.height = Math.round(canvas.height * scale); c.getContext("2d").drawImage(canvas, 0, 0, c.width, c.height); }
        c.toBlob(function (b) {
          if (!b) return resolve(null);
          if (b.size <= maxBytes || (q <= 0.45 && scale <= 0.4)) return resolve(b);
          if (q > 0.55) q -= 0.1; else scale *= 0.85;
          go();
        }, "image/jpeg", q);
      })();
    });
  }
  function toFile(blob) { return new File([blob], "ss-edited-" + Date.now() + ".jpg", { type: "image/jpeg" }); }

  /* ------------------------------------------------------------------ automatic selection */
  // Finds the main subject (a document / card / object on a plainer background) from where the picture has detail.
  function subjectBox(src) {
    try {
      var sc = Math.min(1, 180 / Math.max(src.width, src.height)), w = Math.max(8, Math.round(src.width * sc)), hh = Math.max(8, Math.round(src.height * sc));
      var c = document.createElement("canvas"); c.width = w; c.height = hh; var cx = c.getContext("2d"); cx.drawImage(src, 0, 0, w, hh);
      var d = cx.getImageData(0, 0, w, hh).data, g = new Float32Array(w * hh), i, x, y;
      for (i = 0; i < w * hh; i++) g[i] = .299 * d[i * 4] + .587 * d[i * 4 + 1] + .114 * d[i * 4 + 2];
      var mags = new Float32Array(w * hh), sum = 0, n = 0;
      for (y = 1; y < hh - 1; y++) for (x = 1; x < w - 1; x++) { i = y * w + x; var m = Math.abs(g[i + 1] - g[i - 1]) + Math.abs(g[i + w] - g[i - w]); mags[i] = m; sum += m; n++; }
      var thr = (sum / Math.max(1, n)) * 1.15, row = new Float32Array(hh), col = new Float32Array(w), tot = 0;
      for (y = 1; y < hh - 1; y++) for (x = 1; x < w - 1; x++) { var v = mags[y * w + x]; if (v > thr) { row[y] += v; col[x] += v; tot += v; } }
      if (tot <= 0) return null;
      function span(arr, len) {
        var acc = 0, a = 0, b = len - 1, lo = tot * 0.025, hi = tot * 0.975;
        for (var k = 0; k < len; k++) { acc += arr[k]; if (acc >= lo) { a = k; break; } }
        acc = 0; for (k = 0; k < len; k++) { acc += arr[k]; if (acc >= hi) { b = k; break; } }
        return [a, b];
      }
      var sx = span(col, w), sy = span(row, hh);
      var padX = (sx[1] - sx[0]) * 0.03 + 1, padY = (sy[1] - sy[0]) * 0.03 + 1;
      var l = Math.max(0, sx[0] - padX), t = Math.max(0, sy[0] - padY), r = Math.min(w, sx[1] + padX), b = Math.min(hh, sy[1] + padY);
      var fw = (r - l) / w, fh = (b - t) / hh;
      if ((fw > 0.94 && fh > 0.94) || fw < 0.14 || fh < 0.14) return null;     // nothing clearly separate: keep the whole picture
      return { x: l / sc, y: t / sc, w: (r - l) / sc, h: (b - t) / sc };
    } catch (e) { return null; }
  }
  var faceLib = null;
  function loadFaceLib() {
    if (faceLib) return faceLib;
    faceLib = new Promise(function (res) {
      try {
        var fa = window.faceapi; if (fa) return res(fa);
        var sc = document.createElement("script"); sc.src = "/vendor/face-api.js"; sc.onload = function () { res(window.faceapi || null); }; sc.onerror = function () { res(null); };
        document.head.appendChild(sc);
      } catch (e) { res(null); }
    });
    return faceLib;
  }
  // A face (only inside the Android app where the tiny face model is bundled) -> a neat portrait frame around it.
  function faceBox(src, ratio) {
    return new Promise(function (resolve) {
      var done = false, fin = function (v) { if (!done) { done = true; resolve(v); } };
      setTimeout(function () { fin(null); }, 4500);
      loadFaceLib().then(function (fa) {
        if (!fa || !fa.nets || !fa.nets.tinyFaceDetector) return fin(null);
        var go = function () {
          var sc = Math.min(1, 320 / Math.max(src.width, src.height)), c = document.createElement("canvas");
          c.width = Math.round(src.width * sc); c.height = Math.round(src.height * sc); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height);
          fa.detectSingleFace(c, new fa.TinyFaceDetectorOptions({ inputSize: 224, scoreThreshold: 0.4 })).then(function (r) {
            if (!r) return fin(null);
            var bx = r.box, fw = bx.width / sc, fh = bx.height / sc, cx = (bx.x + bx.width / 2) / sc, cy = (bx.y + bx.height * 0.55) / sc;
            var ar = ratio || 3 / 4, w = fw * 2.5, hgt = w / ar;
            if (hgt < fh * 3.0) { hgt = fh * 3.0; w = hgt * ar; }
            w = Math.min(w, src.width); hgt = Math.min(hgt, src.height); if (w / hgt > ar) w = hgt * ar; else hgt = w / ar;
            fin({ x: clamp(cx - w / 2, 0, src.width - w), y: clamp(cy - hgt * 0.46, 0, src.height - hgt), w: w, h: hgt, face: true });
          }, function () { fin(null); });
        };
        if (fa.nets.tinyFaceDetector.isLoaded) go(); else fa.nets.tinyFaceDetector.loadFromUri("/vendor/models").then(go, function () { fin(null); });
      });
    });
  }
  // tells the shell: this page is now full screen (hides the bottom bar, the top bar and the Study Buddy button)
  function immersive(on) { try { var S = window.parent && window.parent !== window && window.parent.AppShell; if (S) { S.sheet && S.sheet(window, on); S.immersive && S.immersive(window, on); } } catch (e) {} }

  /* ------------------------------------------------------------------ crop / resize editor */
  function edit(input, opts) {
    opts = opts || {}; injectCss();
    var maxBytes = opts.maxBytes || 1024 * 1024;
    return new Promise(function (resolve) {
      loadImage(input).then(function (img) {
        var src = toCanvas(img, 3200);
        var crop = null, ratio = opts.aspect || 0, outMax = opts.outMax || 1024, k = 1;
        var root = h("div", "pt-root");
        var top = h("div", "pt-top");
        var bClose = iconBtn("close", "Cancel");
        var title = h("div", "pt-title", opts.title || "Adjust photo");
        var bOk = h("button", "pt-ib pt-ok", ICON.check + "<span>Use photo</span>"); bOk.type = "button"; bOk.style.cssText += ";";
        bOk.querySelector("svg").style.cssText = "width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.6;stroke-linecap:round;stroke-linejoin:round";
        top.append(bClose, title, bOk);
        var stage = h("div", "pt-stage"), ed = h("div", "pt-ed"), wrap = h("div", "pt-wrap"), cv = h("canvas"), box = h("div", "pt-crop");
        wrap.append(cv, box); ed.appendChild(wrap); stage.appendChild(ed);
        ["nw", "n", "ne", "e", "se", "s", "sw", "w"].forEach(function (n) { var x = h("div", "pt-h " + n); x.dataset.h = n; box.appendChild(x); });
        var bar = h("div", "pt-bar"), info = h("div", "pt-info");
        var rowA = h("div", "pt-row"), rowB = h("div", "pt-row");
        var ratios = [["Free", 0], ["1:1", 1], ["3:4", 3 / 4], ["4:3", 4 / 3], ["4:5", 4 / 5], ["16:9", 16 / 9]];
        rowA.appendChild(h("span", "lab", "Shape"));
        var rBtns = ratios.map(function (r) { var b = h("button", "pt-chip", r[0]); b.type = "button"; b.onclick = function () { ratio = r[1]; applyRatio(); paintChips(); }; rowA.appendChild(b); return [b, r[1]]; });
        var bL = h("button", "pt-chip", ICON.rotL + " Left"), bR = h("button", "pt-chip", ICON.rotR + " Right"), bRs = h("button", "pt-chip", ICON.reset + " Reset");
        [bL, bR, bRs].forEach(function (b) { b.type = "button"; });
        rowB.appendChild(h("span", "lab", "Size"));
        var sizes = [["Small", 640], ["Medium", 1024], ["Large", 1600]];
        var sBtns = sizes.map(function (s) { var b = h("button", "pt-chip", s[0]); b.type = "button"; b.onclick = function () { outMax = s[1]; paintChips(); paintInfo(); }; rowB.appendChild(b); return [b, s[1]]; });
        rowB.append(bL, bR);
        var bAuto = h("button", "pt-chip pt-auto", "✨ Auto"); bAuto.type = "button"; rowA.insertBefore(bAuto, rowA.children[1]);
        var badge = h("div", "pt-badge off", "✨ Auto-selected — drag to adjust"); var touched = false;
        var bRetake = null;
        if (opts.allowRetake) { bRetake = h("button", "pt-chip", ICON.retake + " Retake"); bRetake.type = "button"; rowB.appendChild(bRetake); }
        rowB.appendChild(bRs);
        bar.append(info, rowA, rowB);
        stage.appendChild(badge);
        root.append(top, stage, bar); document.body.appendChild(root); immersive(true);
        var prevOverflow = document.documentElement.style.overflow; document.documentElement.style.overflow = "hidden";

        function paintChips() {
          rBtns.forEach(function (p) { p[0].classList.toggle("on", Math.abs(p[1] - ratio) < 0.001); });
          sBtns.forEach(function (p) { p[0].classList.toggle("on", p[1] === outMax); });
        }
        function outDims() { var s = Math.min(1, outMax / Math.max(crop.w, crop.h)); return [Math.round(crop.w * s), Math.round(crop.h * s)]; }
        function paintInfo() { var d = outDims(); info.textContent = "Result " + d[0] + " × " + d[1] + " px   ·   drag the corners or edges to resize, drag inside to move"; }
        function layout() {
          var r = stage.getBoundingClientRect(), pad = 26;
          var aw = Math.max(50, r.width - pad * 2), ah = Math.max(50, r.height - pad * 2);
          k = Math.min(aw / src.width, ah / src.height);
          var dw = Math.round(src.width * k), dh = Math.round(src.height * k);
          ed.style.cssText = "position:absolute;inset:0";
          wrap.style.left = Math.round((r.width - dw) / 2) + "px"; wrap.style.top = Math.round((r.height - dh) / 2) + "px";
          wrap.style.width = dw + "px"; wrap.style.height = dh + "px";
          cv.width = dw; cv.height = dh; cv.getContext("2d").drawImage(src, 0, 0, dw, dh);
          paintBox();
        }
        function paintBox() {
          box.style.left = crop.x * k + "px"; box.style.top = crop.y * k + "px"; box.style.width = crop.w * k + "px"; box.style.height = crop.h * k + "px";
        }
        function fullCrop() { crop = { x: 0, y: 0, w: src.width, h: src.height }; }
        function applyRatio() {
          if (!ratio) { paintBox(); paintInfo(); return; }
          var W = src.width, H = src.height, cx = crop.x + crop.w / 2, cy = crop.y + crop.h / 2;
          var w = Math.min(W, H * ratio), hh = w / ratio;
          if (hh > H) { hh = H; w = hh * ratio; }
          // keep roughly the same area the person had selected
          var area = crop.w * crop.h, s = Math.sqrt(area / (w * hh)); if (s < 1) { w *= s; hh *= s; }
          crop = { x: clamp(cx - w / 2, 0, W - w), y: clamp(cy - hh / 2, 0, H - hh), w: w, h: hh };
          paintBox(); paintInfo();
        }

        /* dragging */
        var drag = null, MIN = 48;
        function down(e) {
          var t = e.target, hd = t.dataset && t.dataset.h;
          touched = true; badge.classList.add("off");
          drag = { mode: hd || "move", sx: e.clientX, sy: e.clientY, c: { x: crop.x, y: crop.y, w: crop.w, h: crop.h }, id: e.pointerId, el: t };
          try { t.setPointerCapture(e.pointerId); } catch (x) {}
          e.preventDefault(); e.stopPropagation();
        }
        function move(e) {
          if (!drag || e.pointerId !== drag.id) return;
          var dx = (e.clientX - drag.sx) / k, dy = (e.clientY - drag.sy) / k, c0 = drag.c, W = src.width, H = src.height;
          if (drag.mode === "move") {
            crop.x = clamp(c0.x + dx, 0, W - c0.w); crop.y = clamp(c0.y + dy, 0, H - c0.h); crop.w = c0.w; crop.h = c0.h;
          } else {
            var m = drag.mode, l = c0.x, t = c0.y, r = c0.x + c0.w, b = c0.y + c0.h;
            if (m.indexOf("w") >= 0) l = clamp(l + dx, 0, r - MIN);
            if (m.indexOf("e") >= 0) r = clamp(r + dx, l + MIN, W);
            if (m.indexOf("n") >= 0) t = clamp(t + dy, 0, b - MIN);
            if (m.indexOf("s") >= 0) b = clamp(b + dy, t + MIN, H);
            if (ratio) {
              var corner = m.length === 2, w = r - l, hh = b - t;
              if (corner) {
                var ax = m.indexOf("w") >= 0 ? c0.x + c0.w : c0.x, ay = m.indexOf("n") >= 0 ? c0.y + c0.h : c0.y;
                var nw = Math.max(w, hh * ratio);
                var roomX = m.indexOf("w") >= 0 ? ax : W - ax, roomY = m.indexOf("n") >= 0 ? ay : H - ay;
                nw = Math.min(nw, roomX, roomY * ratio); nw = Math.max(nw, MIN); var nh = nw / ratio;
                l = m.indexOf("w") >= 0 ? ax - nw : ax; r = l + nw; t = m.indexOf("n") >= 0 ? ay - nh : ay; b = t + nh;
              } else if (m === "n" || m === "s") {
                var cx = c0.x + c0.w / 2, nh2 = b - t, maxW = 2 * Math.min(cx, W - cx);
                var nw2 = Math.min(nh2 * ratio, maxW); nh2 = nw2 / ratio;
                if (m === "n") { b = c0.y + c0.h; t = b - nh2; } else { t = c0.y; b = t + nh2; }
                l = cx - nw2 / 2; r = cx + nw2 / 2;
              } else {
                var cy = c0.y + c0.h / 2, nw3 = r - l, maxH = 2 * Math.min(cy, H - cy);
                var nh3 = Math.min(nw3 / ratio, maxH); nw3 = nh3 * ratio;
                if (m === "w") { r = c0.x + c0.w; l = r - nw3; } else { l = c0.x; r = l + nw3; }
                t = cy - nh3 / 2; b = cy + nh3 / 2;
              }
            }
            crop = { x: clamp(l, 0, W), y: clamp(t, 0, H), w: Math.max(MIN, Math.min(r, W) - Math.max(l, 0)), h: Math.max(MIN, Math.min(b, H) - Math.max(t, 0)) };
          }
          paintBox(); paintInfo(); e.preventDefault();
        }
        function up(e) { if (drag && e.pointerId === drag.id) drag = null; }
        box.addEventListener("pointerdown", down); box.addEventListener("pointermove", move);
        box.addEventListener("pointerup", up); box.addEventListener("pointercancel", up);

        function close(val) {
          window.removeEventListener("resize", layout); document.documentElement.style.overflow = prevOverflow; root.remove(); immersive(false); resolve(val);
        }
        bClose.onclick = function () { close(null); };
        if (bRetake) bRetake.onclick = function () { close("retake"); };
        bL.onclick = function () { src = rotateCanvas(src, -1); fullCrop(); ratio && applyRatio(); layout(); paintInfo(); autoSelect(false); };
        bR.onclick = function () { src = rotateCanvas(src, 1); fullCrop(); ratio && applyRatio(); layout(); paintInfo(); autoSelect(false); };
        bRs.onclick = function () { src = toCanvas(img, 3200); ratio = opts.aspect || 0; outMax = opts.outMax || 1024; fullCrop(); ratio && applyRatio(); layout(); paintChips(); paintInfo(); };
        bOk.onclick = function () {
          bOk.disabled = true; bOk.style.opacity = ".6";
          var d = outDims(), out = document.createElement("canvas"); out.width = d[0]; out.height = d[1];
          var cx = out.getContext("2d"); cx.imageSmoothingQuality = "high";
          cx.drawImage(src, crop.x, crop.y, crop.w, crop.h, 0, 0, d[0], d[1]);
          encode(out, maxBytes).then(function (b) { if (!b) { close(null); return; } close(toFile(b)); });
        };
        function say(t) { badge.textContent = t; badge.classList.remove("off"); clearTimeout(say.t); say.t = setTimeout(function () { badge.classList.add("off"); }, 3200); }
        // picks the corners for the person: the face when there is one, otherwise the main object of the picture
        function autoSelect(announce) {
          var sb = subjectBox(src);
          if (sb) { crop = { x: sb.x, y: sb.y, w: sb.w, h: sb.h }; if (ratio) applyRatio(); else { paintBox(); paintInfo(); } if (announce) say("✨ Corners selected automatically — drag to adjust"); }
          else { fullCrop(); if (ratio) applyRatio(); else { paintBox(); paintInfo(); } if (announce) say("Whole picture selected — drag the corners to crop"); }
          var mine = ++autoSelect.n;
          if (opts.face !== false) faceBox(src, ratio || opts.aspect || 3 / 4).then(function (fb) {
            if (!fb || mine !== autoSelect.n || (touched && !announce)) return;
            crop = { x: fb.x, y: fb.y, w: fb.w, h: fb.h }; if (ratio) { var a = ratio; ratio = 0; paintBox(); ratio = a; } paintBox(); paintInfo(); say("✨ Face found and framed — drag to adjust");
          });
        }
        autoSelect.n = 0;
        bAuto.onclick = function () { touched = false; autoSelect(true); };
        window.addEventListener("resize", layout);
        fullCrop(); if (ratio) applyRatio();
        paintChips(); requestAnimationFrame(function () { layout(); paintInfo(); if (opts.auto !== false) autoSelect(true); });
      }).catch(function (e) { toast(e && e.message || "Could not open this image"); resolve(null); });
    });
  }

  /* ------------------------------------------------------------------ live camera */
  function camera(opts) {
    opts = opts || {}; injectCss();
    return new Promise(function (resolve) {
      var facing = opts.front ? "user" : "environment", stream = null, torchOn = false, torchOk = false, finished = false, busy = false;
      var root = h("div", "pt-root"), top = h("div", "pt-top");
      var bClose = iconBtn("close", "Close camera"), title = h("div", "pt-title", opts.title || "Take photo"), bTorch = iconBtn("flash", "Flashlight", "dim");
      top.append(bClose, title, bTorch);
      var stage = h("div", "pt-stage"), vid = h("video"); vid.setAttribute("playsinline", ""); vid.setAttribute("autoplay", ""); vid.muted = true;
      var msg = h("div", "pt-msg"); msg.style.display = "none";
      stage.append(vid, msg);
      var dock = h("div", "pt-dock"), L = h("div", "pt-l"), R = h("div", "pt-r"), shut = h("button", "pt-shut"); shut.type = "button"; shut.setAttribute("aria-label", "Take photo");
      var bFlip = iconBtn("flip", "Switch camera");
      R.appendChild(bFlip); L.appendChild(h("div")); dock.append(L, shut, R);
      root.append(top, stage, dock); document.body.appendChild(root); immersive(true);

      function say(t, ms) { msg.textContent = t; msg.style.display = "block"; if (ms) setTimeout(function () { msg.style.display = "none"; }, ms); }
      function stop() { if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; } }
      function setTorchUi() { bTorch.classList.toggle("on", torchOn); bTorch.classList.toggle("dim", !torchOk); }
      function start() {
        stop(); torchOn = false; torchOk = false; setTorchUi();
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say("Camera is not available on this device or browser."); return Promise.resolve(false); }
        return navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1920 }, height: { ideal: 1080 } } }).then(function (s) {
          if (finished) { s.getTracks().forEach(function (t) { t.stop(); }); return false; }
          stream = s; vid.srcObject = s; var tr = s.getVideoTracks()[0], st = {}, caps = {};
          try { st = tr.getSettings() || {}; } catch (e) {} try { caps = tr.getCapabilities ? tr.getCapabilities() : {}; } catch (e) {}
          if (st.facingMode) facing = st.facingMode === "user" ? "user" : "environment";
          vid.classList.toggle("mir", facing === "user");
          torchOk = !!caps.torch; setTorchUi(); msg.style.display = "none";
          var p = vid.play(); if (p && p.catch) p.catch(function () {});
          return true;
        }).catch(function (e) {
          var n = e && e.name; say(n === "NotAllowedError" || n === "SecurityError" ? "Camera permission is off. Allow the camera in your phone or browser settings." : n === "NotFoundError" || n === "OverconstrainedError" ? "That camera isn’t available on this device." : "Could not open the camera.");
          return false;
        });
      }
      function done(val) { if (finished) return; finished = true; stop(); root.remove(); immersive(false); resolve(val); }

      bClose.onclick = function () { done(null); };
      bTorch.onclick = function () {
        if (!stream) return;
        if (!torchOk) { say("Flashlight isn’t available on this camera.", 1800); return; }
        var want = !torchOn;
        stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: want }] }).then(function () { torchOn = want; setTorchUi(); }).catch(function () { say("Could not switch the flashlight.", 1800); });
      };
      bFlip.onclick = function () {
        if (busy) return; busy = true; var prev = facing; facing = facing === "user" ? "environment" : "user";
        start().then(function (ok) { if (!ok && !finished) { facing = prev; return start(); } }).then(function () { busy = false; });
      };
      shut.onclick = function () {
        if (!stream || !vid.videoWidth || busy) return; busy = true;
        var w = vid.videoWidth, hh = vid.videoHeight, k = Math.min(1, 2200 / Math.max(w, hh));
        var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(hh * k);
        var x = c.getContext("2d"); if (facing === "user") { x.translate(c.width, 0); x.scale(-1, 1); } x.drawImage(vid, 0, 0, c.width, c.height);
        stop(); root.style.visibility = "hidden";
        edit(c, { title: opts.title || "Adjust photo", allowRetake: true, aspect: opts.aspect, maxBytes: opts.maxBytes }).then(function (r) {
          busy = false;
          if (r === "retake") { root.style.visibility = ""; start(); return; }
          done(r || null);
        });
      };
      start();
    });
  }

  window.PhotoTools = { camera: camera, edit: edit };
})();
