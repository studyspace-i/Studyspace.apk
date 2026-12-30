/* Study Space — Aadhaar card scanner + boxes
 * ------------------------------------------------------------------------------------------------
 *  Reading the card happens INSIDE the browser (PaddleOCR PP-OCRv4 models through ONNX Runtime + OpenCV), in a background
 *  Web Worker (assets/ocr-worker.js + ocr-pool.js) so the page never freezes and several students can work at once —
 *  every device does its own reading, the server does none. Browsers without worker support use the old on-page reader.
 *  The picture is never sent to any OCR / third-party service. It goes only to YOUR server, which stores it
 *  PRIVATELY in ImageDB. Files for the reader live in /assets/ocr/ (cut in 4 MB pieces, see manifest.json).
 *
 *  Aadhaar.mountField(el)           -> the "Aadhaar Card" section of Admit Student   (.validate() .upload() .data())
 *  Aadhaar.mountCard(el, {studentId}) -> the box on the student page (admin) ; without studentId = the student's own box
 *  Aadhaar.scan(file|null, {needConsent}) -> opens the corner editor + number check, resolves {blob, number, valid, consent} | null
 */
(function () {
  "use strict";
  var OCR_BASE = "/assets/ocr/", VER = "2", WARP_W = 880;

  // ---------- number helpers ----------
  var D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  var P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(n) { var c = 0, a = String(n).split("").reverse(); for (var i = 0; i < a.length; i++) c = D[c][P[i % 8][+a[i]]]; return c === 0; }
  function clean(s) { return String(s || "").replace(/\D+/g, "").slice(0, 12); }
  function valid(n) { return /^[2-9]\d{11}$/.test(n) && verhoeff(n); }
  function fmt(n) { return clean(n).replace(/(\d{4})(?=\d)/g, "$1 "); }
  /** what the screen shows: only the last 4 digits (the full number stays in memory and is saved encrypted by the server) */
  function maskNum(n) { n = clean(n); return n.length === 12 ? "XXXX XXXX " + n.slice(8) : ""; }
  /** which side does a reading look like? ("front" has name / birth date / gender, "back" has the address) */
  function sideKind(pf, pb) {
    var f = (pf.name ? 1 : 0) + ((pf.dob || pf.yob) ? 1 : 0) + (pf.gender ? 1 : 0), b = (pb.pincode ? 1 : 0) + (pb.careOf ? 1 : 0) + (pb.address ? 1 : 0);
    return f > b ? "front" : b > f ? "back" : "unknown";
  }
  var SIDE_MSG = {
    ok: "Aadhaar number verified successfully. Both sides match.",
    mismatch: "Aadhaar number mismatch. The front and back images do not contain the same Aadhaar number. Please upload the correct documents.",
    unreadable: "Unable to extract the Aadhaar number. The uploaded image may be unclear or defective. Please upload a clear image.",
    missing: "Both front and back sides of the Aadhaar card are required for verification.",
    wrongside: "The two pictures look like the same side of the card. Please put the front side under “Front side” and the back side under “Back side”.",
  };
  /** -> {ok, cls, text} for the little status line under the number box */
  function judge(n) {
    n = clean(n);
    if (!n) return { ok: null, text: "Not added (you can leave it empty)", cls: "text-gray-500" };
    if (n.length < 12) return { ok: false, text: "Type all 12 digits (" + n.length + "/12)", cls: "text-amber-600" };
    if (/^[01]/.test(n)) return { ok: false, text: "✗ Wrong — a real Aadhaar number never starts with 0 or 1", cls: "text-red-600" };
    if (!verhoeff(n)) return { ok: false, text: "✗ Wrong number — check every digit (checksum failed)", cls: "text-red-600" };
    return { ok: true, text: "✓ Correct Aadhaar number (checksum OK)", cls: "text-green-600" };
  }

  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function note(msg, type) { if (typeof toast === "function") toast(msg, type || "success"); else alert(msg); }

  // ---------- reader engine (downloaded once, then cached by the browser) ----------
  var enginePromise = null, engineListeners = [], engineReady = false;
  function onEngine(fn) { engineListeners.push(fn); return function () { engineListeners = engineListeners.filter(function (x) { return x !== fn; }); }; }
  function emitEngine(msg, frac) { engineListeners.slice().forEach(function (f) { try { f(msg, frac); } catch (e) {} }); }
  var legacyPromise = null;
  /** the OLD way: the reader runs on the page itself. Now used only when the background reader cannot start. */
  function loadLegacyEngine() {
    if (!legacyPromise) {
      legacyPromise = (async function () {
        var man = await (await fetch(OCR_BASE + "manifest.json?v=" + VER, { cache: "no-cache" })).json();
        var total = 0, done = 0, urls = {};
        Object.keys(man).forEach(function (k) { total += man[k].size; });
        emitEngine("Preparing the card reader…", 0);
        await Promise.all(Object.keys(man).map(async function (k) {           // all files at the same time
          var parts = await Promise.all(man[k].parts.map(async function (p) {
            var r = await fetch(OCR_BASE + p + "?v=" + VER, { cache: "force-cache" });
            if (!r.ok) throw new Error("Reader file missing: " + p);
            var b = await r.arrayBuffer(); done += b.byteLength;
            emitEngine("Preparing the card reader… " + Math.round(done * 100 / total) + "%", done / total);
            return b;
          }));
          urls[k] = URL.createObjectURL(new Blob(parts, { type: man[k].type }));
        }));
        var mod = await import(urls.engine);
        mod.configure({ base: OCR_BASE, urls: { det: urls.det, rec: urls.rec, dict: urls.dict, wasmMjs: urls.wasmMjs, wasmWasm: urls.wasmWasm } });
        engineReady = true; emitEngine("Card reader ready", 1);
        return mod;
      })();
      legacyPromise.catch(function () { legacyPromise = null; engineReady = false; });
    }
    return legacyPromise;
  }
  var scriptLoads = {};
  function loadScriptOnce(src) {
    return scriptLoads[src] || (scriptLoads[src] = new Promise(function (res, rej) {
      var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { delete scriptLoads[src]; rej(new Error("Could not load " + src)); }; document.head.appendChild(s);
    }));
  }
  function loadEngine(setStatus) {
    var off = setStatus ? onEngine(setStatus) : null;
    if (!enginePromise) {
      enginePromise = (async function () {
        try {
          await loadScriptOnce("/assets/ocr-pool.js?v=1");
          if (window.OcrPool && OcrPool.supported() && !window.AADHAAR_NO_WORKER) {
            emitEngine("Preparing the card reader…", 0);
            var pool = await OcrPool.create({ base: OCR_BASE, ver: VER, workerVer: "1", onProgress: emitEngine, fallback: loadLegacyEngine, jobTimeout: window.AADHAAR_JOB_TIMEOUT });
            engineReady = true; emitEngine("Card reader ready", 1);
            return pool;
          }
        } catch (e) { console.warn("Background card reader not available — using the page reader.", e && e.message); }
        return loadLegacyEngine();
      })();
      enginePromise.catch(function () { enginePromise = null; engineReady = false; });
    }
    var p = enginePromise;
    if (off) { var done = function () { off(); }; p.then(done, done); }
    return p;
  }

  async function fileToCanvas(file, max) {
    if (file && file.getContext) return file;
    var bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) {
      bmp = await new Promise(function (res, rej) { var u = URL.createObjectURL(file), im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error("This file is not a picture")); }; im.src = u; });
    }
    var w = bmp.width || bmp.naturalWidth, h = bmp.height || bmp.naturalHeight, s = Math.min(1, max / Math.max(w, h));
    var c = document.createElement("canvas"); c.width = Math.round(w * s); c.height = Math.round(h * s);
    c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
    return c;
  }
  function canvasBlob(c, q) { return new Promise(function (res) { c.toBlob(res, "image/jpeg", q || 0.9); }); }

  // ---------- the scanner window ----------
  function scan(file, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var back = el("div", "fixed inset-0 z-[100] flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4");
      var box = el("div", "max-h-[96vh] w-full overflow-y-auto rounded-t-2xl bg-white p-4 shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-5");
      back.appendChild(box); document.body.appendChild(back);
      var closed = false;
      function close(v) { if (closed) return; closed = true; back.remove(); resolve(v || null); }
      var src = null, corners = null, card = null, engine = null, drag = -1;

      // ---- step 3: number check (also used alone for "type number only") ----
      function stepNumber(ocr) {
        box.innerHTML = "";
        box.appendChild(el("h3", "mb-1 text-base font-semibold text-gray-800", "🪪 Check the Aadhaar number"));
        box.appendChild(el("p", "mb-3 text-xs text-gray-500", card ? "The number below was read from the card. Please compare it with the card and correct it if needed." : "Type the 12-digit Aadhaar number."));
        if (card) { var pv = el("img", "mb-3 w-full rounded-lg border border-gray-200"); pv.src = card.toDataURL("image/jpeg", 0.8); box.appendChild(pv); }
        var inp = el("input", "w-full rounded-md border border-gray-300 px-3 py-2 text-center text-xl font-semibold tracking-widest focus:border-blue-500 focus:outline-none");
        inp.setAttribute("inputmode", "numeric"); inp.setAttribute("autocomplete", "off"); inp.placeholder = "XXXX XXXX XXXX"; inp.maxLength = 14;
        inp.value = fmt(ocr && ocr.number || "");
        var stat = el("p", "mt-1 text-center text-sm font-medium");
        box.appendChild(inp); box.appendChild(stat);
        var alts = ocr && ocr.candidates ? ocr.candidates.filter(function (c) { return valid(c) && c !== ocr.number; }) : [];
        if (alts.length) {
          var chips = el("div", "mt-2 flex flex-wrap items-center justify-center gap-1 text-xs text-gray-500", "Other possible numbers: ");
          alts.forEach(function (c) { var b = el("button", "rounded-full border border-gray-300 px-2 py-0.5 font-mono hover:bg-gray-50", fmt(c)); b.type = "button"; b.onclick = function () { inp.value = fmt(c); refresh(); }; chips.appendChild(b); });
          box.appendChild(chips);
        }
        if (card && ocr && !ocr.number) box.appendChild(el("p", "mt-2 rounded-md bg-amber-50 p-2 text-xs text-amber-700", "The number could not be read clearly. Go back and move the 4 blue dots exactly onto the card corners, or type the number yourself."));
        var cons = null;
        if (opts.needConsent) {
          var lab = el("label", "mt-3 flex items-start gap-2 text-xs text-gray-600");
          cons = el("input"); cons.type = "checkbox"; cons.className = "mt-0.5";
          lab.appendChild(cons); lab.appendChild(el("span", null, "The Aadhaar holder agrees that this study center keeps the card and number for admission records. Only the center admin and the student can see it."));
          box.appendChild(lab);
        }
        var row = el("div", "mt-4 flex flex-wrap justify-end gap-2");
        var bBack = el("button", "rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50", card && src ? "← Corners" : "Cancel");
        var bOk = el("button", "rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40", opts.needConsent ? "Save Aadhaar" : "Use this card");
        bBack.type = bOk.type = "button"; row.appendChild(bBack); row.appendChild(bOk); box.appendChild(row);
        bBack.onclick = function () { if (card && src) stepCorners(); else close(null); };
        function refresh() {
          inp.value = fmt(inp.value);
          var j = judge(inp.value); stat.className = "mt-1 text-center text-sm font-medium " + j.cls; stat.textContent = j.text;
          bOk.disabled = j.ok === false || (j.ok === null && !card) || (opts.needConsent && !cons.checked);
        }
        inp.addEventListener("input", refresh); if (cons) cons.addEventListener("change", refresh); refresh();
        bOk.onclick = async function () {
          bOk.disabled = true; bOk.textContent = "Please wait…";
          var blob = card ? await canvasBlob(card, 0.9) : null, n = clean(inp.value);
          close({ blob: blob, number: n, valid: valid(n), consent: cons ? cons.checked : false });
        };
      }

      // ---- step 2: read the straightened card ----
      async function readNow() {
        box.innerHTML = "";
        box.appendChild(el("h3", "mb-2 text-base font-semibold text-gray-800", "Reading the card…"));
        var st = el("p", "text-sm text-gray-500", "Straightening the card and reading the number…"); box.appendChild(st);
        var pv = el("img", "mt-3 w-full rounded-lg border border-gray-200 opacity-70"); box.appendChild(pv);
        try {
          card = await engine.warpCard(src, corners);
          if (opts.noNumber) { close({ canvas: card }); return; }
          pv.src = card.toDataURL("image/jpeg", 0.6);
          var res = await engine.readAadhaar(card, function (m) { st.textContent = m; });
          stepNumber(res);
        } catch (e) {
          console.error(e);
          card = src; stepNumber({ number: "", candidates: [] });
        }
      }

      // ---- step 1: corners ----
      function stepCorners() {
        box.innerHTML = "";
        box.appendChild(el("h3", "mb-1 text-base font-semibold text-gray-800", "🪪 Aadhaar card"));
        var hint = el("p", "mb-2 text-xs text-gray-500", "Drag the 4 blue dots onto the 4 corners of the card. Then press “Crop & read number”.");
        var status = el("p", "mb-2 text-xs font-medium text-blue-700", "");
        var maxW = Math.min(window.innerWidth - 56, 680), sc = Math.min(1, maxW / src.width);
        var cv = el("canvas", "mx-auto block rounded-lg border border-gray-200"); cv.style.touchAction = "none";
        cv.width = Math.round(src.width * sc); cv.height = Math.round(src.height * sc); cv.style.maxWidth = "100%";
        box.appendChild(hint); box.appendChild(status); box.appendChild(cv);
        var row = el("div", "mt-3 flex flex-wrap justify-between gap-2");
        var bCancel = el("button", "rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50", "Cancel");
        var bAuto = el("button", "rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-700 hover:bg-gray-50", "Auto-detect again");
        var bGo = el("button", "rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40", "Crop & read number");
        [bCancel, bAuto, bGo].forEach(function (b) { b.type = "button"; row.appendChild(b); }); box.appendChild(row);
        var ctx = cv.getContext("2d");
        function draw() {
          ctx.drawImage(src, 0, 0, cv.width, cv.height);
          if (!corners) return;
          ctx.lineWidth = 3; ctx.strokeStyle = "#2563eb"; ctx.fillStyle = "rgba(37,99,235,.15)";
          ctx.beginPath(); corners.forEach(function (p, i) { var x = p.x * sc, y = p.y * sc; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath(); ctx.fill(); ctx.stroke();
          corners.forEach(function (p) { ctx.beginPath(); ctx.arc(p.x * sc, p.y * sc, 13, 0, 7); ctx.fillStyle = "#2563eb"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke(); });
        }
        function pos(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * (cv.width / r.width) / sc, y: (e.clientY - r.top) * (cv.height / r.height) / sc }; }
        cv.onpointerdown = function (e) {
          if (!corners) return; var q = pos(e), best = -1, bd = 1e9;
          corners.forEach(function (p, i) { var d = Math.hypot(p.x - q.x, p.y - q.y); if (d < bd) { bd = d; best = i; } });
          if (bd * sc < 40) { drag = best; cv.setPointerCapture(e.pointerId); e.preventDefault(); }
        };
        cv.onpointermove = function (e) { if (drag < 0) return; var q = pos(e); corners[drag] = { x: Math.max(0, Math.min(src.width, q.x)), y: Math.max(0, Math.min(src.height, q.y)) }; draw(); };
        cv.onpointerup = cv.onpointercancel = function () { drag = -1; };
        function defaultCorners() { var mx = src.width * 0.08, my = src.height * 0.12; return [{ x: mx, y: my }, { x: src.width - mx, y: my }, { x: src.width - mx, y: src.height - my }, { x: mx, y: src.height - my }]; }
        async function auto() {
          bGo.disabled = bAuto.disabled = true;
          try {
            if (!engine) { status.textContent = "Preparing the card reader…"; engine = await loadEngine(function (m) { status.textContent = m; }); }
            status.textContent = "Looking for the card corners…";
            var c = await engine.detectCorners(src);
            corners = c || defaultCorners();
            status.textContent = c ? "✓ Card found. Check the dots, then press “Crop & read number”." : "Could not find the corners by itself — please drag the 4 dots onto the card corners.";
          } catch (e) {
            console.error(e); corners = corners || defaultCorners();
            status.textContent = "The card reader could not start. You can still type the number yourself.";
            bGo.textContent = "Continue and type number";
            bGo.onclick = function () { card = src; stepNumber({ number: "", candidates: [] }); };
          }
          bGo.disabled = bAuto.disabled = false; draw();
        }
        bCancel.onclick = function () { close(null); };
        bAuto.onclick = auto;
        bGo.onclick = function () { if (engine) readNow(); };
        corners = corners || defaultCorners(); draw(); auto();
      }

      // ---- start ----
      if (!file) { card = null; stepNumber(null); return; }
      box.appendChild(el("p", "py-8 text-center text-sm text-gray-500", "Opening the picture…"));
      fileToCanvas(file, 1800).then(function (c) { src = c; stepCorners(); }).catch(function (e) { note(e.message || "Could not open this picture", "error"); close(null); });
    });
  }

  // ---------- serialises the card reader (one picture at a time) ----------
  var lockQ = Promise.resolve();
  /** the text model reads one picture at a time (one CPU thread); decoding, straightening and the cloud call of the other picture run meanwhile */
  function oneAtATime(fn) { var p = lockQ.then(fn, fn); lockQ = p.catch(function () {}); return p; }

  function fitCanvas(c, max) {
    var m = Math.max(c.width, c.height); if (m <= max) return c;
    var k = max / m, o = document.createElement("canvas"); o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
    o.getContext("2d").drawImage(c, 0, 0, o.width, o.height); return o;
  }
  var tick = function () { return new Promise(function (r) { setTimeout(r, 0); }); };

  function rotateCanvas(c, deg) {
    var o = document.createElement("canvas"), r = deg % 180 !== 0;
    o.width = r ? c.height : c.width; o.height = r ? c.width : c.height;
    var x = o.getContext("2d"); x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2);
    return o;
  }

  // ---------- optional cloud help (your Cloudflare worker, called through YOUR server) ----------
  var cloud = { on: null, ask: null };
  var CLOUD_KEY = "ss_ocr_cloud", CLOUD_TTL = 6 * 3600 * 1000;    // "is the optional cloud helper on?" is asked at most once per 6 hours per device (it is just yes / no)
  function cloudEnabled() {
    if (!cloud.ask) {
      var saved = null; try { saved = JSON.parse(localStorage.getItem(CLOUD_KEY) || "null"); } catch (e) {}
      if (saved && typeof saved.on === "boolean" && Date.now() - saved.t < CLOUD_TTL) { cloud.on = saved.on; cloud.ask = Promise.resolve(saved.on); }
      else cloud.ask = fetch("/api/admin/aadhaar/ocr-status", { credentials: "include", cache: "no-store" })
        .then(function (r) { return r.json(); }).then(function (j) { return !!(j && j.data && j.data.enabled); }, function () { return false; })
        .then(function (on) {                                                  // every answer is remembered (also "no" / errors), so a busy day never repeats the question
          cloud.on = on; try { localStorage.setItem(CLOUD_KEY, JSON.stringify({ on: on, t: Date.now() })); } catch (e) {}
          return on;
        });
    }
    return cloud.ask;
  }
  async function cloudLines(canvas) {
    var blob = await canvasBlob(canvas, 0.85), ctl = new AbortController(), timer = setTimeout(function () { ctl.abort(); }, 11000);
    try {
      var r = await fetch("/api/admin/aadhaar/ocr", { method: "POST", credentials: "include", signal: ctl.signal, headers: { "X-CSRF-Token": getCookie("csrf_token") || "", "Content-Type": "image/jpeg" }, body: blob });
      var j = await r.json(); if (!r.ok || !j.data || !j.data.lines) throw new Error("cloud");
      return j.data.lines.map(function (t, i) { return { text: t, mean: 0.9, x: 0, y: i * 40, h: 30 }; });
    } finally { clearTimeout(timer); }
  }

  /** The whole background job for ONE picture: corners -> straighten -> read text -> pick out the fields.
   *  The on-device reader and (if switched on) the cloud reader run side by side; the first GOOD answer wins.
   *  say(message, percent) drives the progress bar. */
  async function processCard(file, side, say, straight, localOnly) {
    var useCloud = localOnly ? Promise.resolve(false) : cloudEnabled();                                                // asked once, in parallel with loading
    var off = onEngine(function (m, f) { say(m, 3 + Math.round(f * 17)); });
    var engine; try { engine = await loadEngine(); } finally { off(); }
    var src = file.getContext ? file : await fileToCanvas(file, 1400);
    say("Finding the card…", 22); await tick();
    var corners = null; try { corners = straight ? null : await engine.detectCorners(src); } catch (e) { console.warn(e); }
    say("Straightening the card…", 34); await tick();
    var card = corners ? await engine.warpCard(src, corners, WARP_W) : fitCanvas(src, WARP_W + 100);
    // every candidate reading is judged as a FRONT and as a BACK, so a picture put on the wrong side is still understood
    var scoreF = function (p) { return (p.valid ? 100 : 0) + (p.name ? 10 : 0) + (p.dob ? 5 : 0); };
    var scoreB = function (p) { return (p.pincode ? 50 : 0) + (p.careOf ? 20 : 0) + (p.address ? 10 : 0); };
    var enoughF = function (p) { return p.valid; }, enoughB = function (p) { return p.pincode && (p.careOf || p.address); };
    var goodF = function (p) { return p.valid && (p.name || p.dob); };
    var judgeLines = function (lines, c, via) {
      var pf = AadhaarParse.front(lines), pb = AadhaarParse.back(lines), sf = scoreF(pf), sb = scoreB(pb);
      var wantF = side === "front";
      return { pf: pf, pb: pb, card: c, lines: lines, via: via, sc: wantF ? Math.max(sf, sb * 2) : Math.max(sb * 2, sf), scF: sf, scB: sb,
               enough: !!(enoughF(pf) || enoughB(pb)), good: !!(goodF(pf) || enoughB(pb)) };
    };
    var cancelled = false;

    var cloudP = null;
    if (await useCloud) {
      cloudP = cloudLines(card).then(function (lines) { return judgeLines(lines, card, "cloud"); }).catch(function () { return null; });
    }
    var localP = (async function () {
      var best = null, rots = [0, 180, 90, 270];
      for (var i = 0; i < rots.length && !cancelled; i++) {
        var c = rots[i] ? rotateCanvas(card, rots[i]) : card;
        say(i ? "Card looks turned — trying another angle…" : (cloudP ? "Reading the " + side + " (device + cloud)…" : "Reading the text on the " + side + "…"), i ? 50 + i * 12 : 45); await tick();
        var readIt = function () { return engine.readLines(c); }, lines = engine.parallel ? await readIt() : await oneAtATime(readIt), cand = judgeLines(lines, c, "device");
        if (!best || cand.sc > best.sc) best = cand;
        if (cand.enough) break;
      }
      return best;
    })();

    var racers = cloudP ? [localP, cloudP] : [localP];
    var first = null;
    if (racers.length > 1) {
      first = await Promise.race([
        Promise.any(racers.map(function (pr) { return pr.then(function (r) { return r && r.good ? r : Promise.reject(); }); })).catch(function () { return null; }),
        Promise.all(racers).then(function () { return null; }),
      ]);
    }
    if (!first) { var all = (await Promise.all(racers)).filter(Boolean); first = all.sort(function (a, b) { return b.sc - a.sc; })[0]; }
    cancelled = true;
    say("Filling the details…", 95); await tick();
    return { src: src, corners: corners, card: first.card, pf: first.pf, pb: first.pb, parsed: side === "front" ? first.pf : first.pb, lines: first.lines || null, via: first.via, ok: side === "front" ? first.scF >= 100 : first.scB >= 30 };
  }

  // ---------- comparing what was typed with what the card says ----------
  function normName(s) { return String(s || "").toLowerCase().replace(/[^a-z\u0900-\u097f ]/g, " ").replace(/\s+/g, " ").trim(); }
  function lev(a, b) { var m = a.length, n = b.length, d = []; for (var i = 0; i <= m; i++) { d[i] = [i]; } for (var j = 1; j <= n; j++) d[0][j] = j;
    for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[m][n]; }
  /** "ok" | "near" | "diff" | "empty" (nothing typed) | "nocard" (card gave nothing) */
  function cmpName(typed, card) {
    var t = normName(typed), c = normName(card);
    if (!c) return "nocard"; if (!t) return "empty";
    var ts = t.split(" ").sort().join(" "), cs = c.split(" ").sort().join(" ");
    if (ts === cs) return "ok";
    var tt = t.split(" "), ct = c.split(" ");
    if (tt.length >= 2 && tt.every(function (w) { return ct.indexOf(w) > -1; })) return "near";       // middle name missing
    if (ct.length >= 2 && ct.every(function (w) { return tt.indexOf(w) > -1; })) return "near";
    var r = 1 - lev(ts, cs) / Math.max(ts.length, cs.length);
    return r >= 0.8 ? "near" : "diff";
  }
  function parseDob(s) { var m = String(s || "").match(/(\d{1,2})\D+(\d{1,2})\D+(\d{4})/); if (m) return { d: +m[1], m: +m[2], y: +m[3] }; m = String(s || "").match(/^\s*(\d{4})\s*$/); return m ? { y: +m[1] } : null; }
  function cmpDob(typed, card) {
    var c = parseDob(card.dob || card.yob); if (!c) return "nocard"; var t = parseDob(typed); if (!t) return "empty";
    if (c.d == null || t.d == null) return t.y === c.y ? "ok" : "diff";
    return t.d === c.d && t.m === c.m && t.y === c.y ? "ok" : "diff";
  }
  function cmpNum(typed, card) { typed = clean(typed); if (!card) return "nocard"; if (!typed) return "empty"; return typed === card ? "ok" : "diff"; }

  // ---------- Admit Student ----------
  //  o.tiles   : front / back picture tiles (right of the student photo)
  //  o.fields  : Aadhaar number + date of birth (inside Personal Details)
  //  o.verify  : "Verification with Aadhaar" panel (inside Personal Details)
  //  o.addr    : permanent address block (bottom of the page)
  //  o.getForm(): {name, father}   o.onFill(values, force)   o.watch: ids of inputs to re-verify on typing
  function mountAdmission(o) {
    var st = {
      sides: { front: { blob: null, src: null, ref: "", refBlob: null, busy: false }, back: { blob: null, src: null, ref: "", refBlob: null, busy: false } },
      f: { number: "", name: "", father: "", rel: "", dob: "", yob: "", address: "", city: "", district: "", state: "", pincode: "", raw: "" },
      card: { name: "", father: "", number: "", dob: "", yob: "" }, read: { front: false, back: false }, consent: false,
    };
    var btn = "rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 w-full text-left";
    var inpc = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white";
    var lab = "mb-1 block text-xs font-medium text-gray-600";
    var STEPS = ["Prepare", "Find card", "Read text", "Fill"];

    function tile(side, title) {
      return '<div class="rounded-xl border border-gray-200 p-3" data-side="' + side + '">' +
        '<p class="mb-2 flex items-center justify-between text-xs font-semibold text-gray-600"><span>' + title + '</span><span class="t-badge hidden rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">READ ✓</span></p>' +
        '<div class="relative mb-2 flex aspect-[1.586/1] w-full items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400">' +
        '<span class="t-ph px-2 text-center text-xs">No picture</span><img class="t-img hidden h-full w-full object-cover" alt="Aadhaar ' + side + '" />' +
        '<div class="t-wait pointer-events-none absolute inset-0 hidden flex-col items-center justify-center gap-1 bg-white/60 text-blue-700"><svg class="aad-spin h-7 w-7" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".2" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><span class="text-[11px] font-bold">⏳ Reading…</span></div><div class="t-scan pointer-events-none absolute inset-x-0 top-0 hidden h-1 bg-blue-500/80 shadow-[0_0_12px_3px_rgba(37,99,235,.55)]" style="animation:aadScan 1.6s ease-in-out infinite alternate"></div></div>' +
        '<div class="t-prog mb-2 hidden"><div class="h-1.5 w-full overflow-hidden rounded-full bg-gray-200"><div class="t-bar h-full rounded-full bg-blue-600 transition-all duration-300" style="width:0%"></div></div>' +
        '<div class="t-steps mt-1.5 flex justify-between text-[10px] font-medium text-gray-400">' + STEPS.map(function (x) { return "<span>" + x + "</span>"; }).join("") + '</div></div>' +
        '<p class="t-status mb-2 min-h-[1.1rem] text-[11px] text-gray-500"></p>' +
        '<div class="flex flex-col gap-1.5">' +
        '<button type="button" class="t-cam ' + btn + '">📷 Take Photo</button><button type="button" class="t-file ' + btn + '">📁 Choose File</button>' +
        '<button type="button" class="t-adj hidden ' + btn + '">✂️ Adjust corners</button><button type="button" class="t-del hidden px-1 text-left text-sm text-red-600 hover:underline">Remove</button>' +
        '<input type="file" accept="image/*" capture="environment" class="t-in-cam hidden" /><input type="file" accept="image/*" multiple class="t-in-file hidden" /></div></div>';
    }
    if (!document.getElementById("aad-css")) { var cs = document.createElement("style"); cs.id = "aad-css"; cs.textContent = "@keyframes aadScan{from{transform:translateY(0)}to{transform:translateY(8.5rem)}}@keyframes aadPulse{50%{opacity:.45}}@keyframes aadSpin{to{transform:rotate(360deg)}}.aad-spin{animation:aadSpin .9s linear infinite}.aad-filled{background:#eff6ff!important;box-shadow:0 0 0 2px #bfdbfe}.aad-green{background:#f0fdf4!important;box-shadow:0 0 0 2px #86efac}"; document.head.appendChild(cs); }

    o.tiles.innerHTML =
      '<div class="mb-1 flex items-center justify-between gap-2"><h2 class="text-sm font-semibold text-gray-700">Aadhaar Card <span class="font-normal text-gray-400">(optional)</span></h2><span id="ad-ready" class="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-semibold text-gray-500">⚡ Reader loading…</span></div>' +
      '<ol id="ad-steps" class="mb-3 flex items-center gap-1.5 text-[11px] font-semibold"></ol>' +
      '<div class="grid grid-cols-2 gap-3">' + tile("front", "Front side") + tile("back", "Back side") + "</div>" +
      '<div id="ad-side" class="mt-3 hidden rounded-lg border p-3 text-xs" role="status" aria-live="polite"></div>' +
      '<div id="ad-done" class="mt-3 hidden items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-xs font-semibold text-green-800"><span>✓ Card read — details are filled in. Check them from top to bottom.</span><button type="button" id="ad-go" class="rounded border border-green-300 bg-white px-2 py-1 text-[11px] font-bold text-green-700 hover:bg-green-100">Go to details ↓</button></div>' +
      '<label class="mt-3 flex items-start gap-2 text-xs text-gray-600"><input type="checkbox" id="ad-cons" class="mt-0.5" /><span>I have checked the Aadhaar details against the card, and the Aadhaar holder agrees that the study center keeps the card and number for admission records. Only the center admin and the student can see it; it can be removed any time.</span></label>';

    o.addr.innerHTML =
      '<div class="mb-3 flex flex-wrap items-center justify-between gap-2"><h3 class="text-sm font-bold text-green-900">🏠 Permanent address</h3></div>' +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div class="col-span-2"><label class="' + lab + '">Address</label><textarea id="aa-line" rows="2" maxlength="300" placeholder="Address as printed on the card" class="' + inpc + ' min-h-[3.5rem] resize-y text-base leading-snug"></textarea></div>' +
      '<div class="col-span-1"><label class="' + lab + '">Village / City</label><input id="aa-city" maxlength="100" class="' + inpc + '" /></div>' +
      '<div class="col-span-1"><label class="' + lab + '">State / UT</label><select id="aa-state" class="' + inpc + '"></select></div>' +
      '<div class="col-span-1"><label class="' + lab + '">District</label><select id="aa-district" class="' + inpc + '"></select><input id="aa-district-other" maxlength="100" placeholder="Type district name" class="mt-1 hidden ' + inpc + '" /></div>' +
      '<div class="col-span-1"><label class="' + lab + '">Pincode</label><input id="aa-pin" inputmode="numeric" maxlength="6" placeholder="6-digit" class="' + inpc + '" /><p id="aa-hint" class="mt-1 text-[11px] text-gray-500"></p><button type="button" id="aa-unlock" class="hidden text-[11px] text-blue-600 hover:underline">My pincode starts differently</button></div>' +
      '</div>';

    var T = function (side) { return o.tiles.querySelector('[data-side="' + side + '"]'); };
    var Q = function (id) { return document.getElementById(id); };
    var geoA = IndiaGeo.bind({ state: Q("aa-state"), district: Q("aa-district"), other: Q("aa-district-other") });
    var pinA = window.IndiaPins ? IndiaPins.bindPincode({ input: Q("aa-pin"), hint: Q("aa-hint"), unlock: Q("aa-unlock") }, function () { return { state: Q("aa-state").value, district: geoA.district() }; }) : null;
    function hasAny() { return !!(st.f.number || st.sides.front.blob || st.sides.back.blob); }

    // ---- FRONT + BACK check: both sides must show the same Aadhaar number.
    //  This is a document-consistency check only — it does not prove that the card is genuine.
    //  The numbers live only in this page's memory (never in storage, never in the console) and are shown masked.
    function sideCheck() {
      var F = st.sides.front, B = st.sides.back, has = function (x) { return !!(x.blob || x.preview); };
      if (!has(F) && !has(B)) return { state: "none" };
      if (F.busy || B.busy) return { state: "reading" };
      if (has(F) !== has(B)) return { state: "missing", text: SIDE_MSG.missing };
      var bad = [!F.num ? "Front side" : "", !B.num ? "Back side" : ""].filter(Boolean);
      if (bad.length) return { state: "unreadable", text: SIDE_MSG.unreadable, detail: "Could not read the number on: " + bad.join(" and ") + "." };
      if ((F.kind === B.kind && F.kind !== "unknown") || (F.kind === "back" && B.kind === "front")) return { state: "wrongside", text: SIDE_MSG.wrongside, detail: "" };
      return F.num === B.num ? { state: "match", text: SIDE_MSG.ok } : { state: "mismatch", text: SIDE_MSG.mismatch };
    }
    function paintSide() {
      var box = Q("ad-side"); if (!box) return;
      var c = sideCheck(); box.classList.toggle("hidden", c.state === "none");
      if (c.state === "none") { box.innerHTML = ""; return; }
      var F = st.sides.front, B = st.sides.back;
      if (c.state === "reading") { box.className = "mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs text-blue-800"; box.innerHTML = "⏳ Reading the card… the front / back check runs when both pictures are read."; return; }
      var tone = c.state === "match" ? "border-green-200 bg-green-50 text-green-800" : c.state === "mismatch" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800";
      var icon = c.state === "match" ? "✓" : c.state === "mismatch" ? "✗" : "⚠";
      box.className = "mt-3 rounded-lg border p-3 text-xs " + tone;
      var nums = F.num && B.num ? '<p class="mt-1 font-mono text-[11px] opacity-80">Front ' + maskNum(F.num) + " · Back " + maskNum(B.num) + "</p>" : "";
      box.innerHTML = '<p class="font-semibold">' + icon + " " + esc(c.text) + "</p>" + (c.detail ? '<p class="mt-1">' + esc(c.detail) + "</p>" : "") + nums;
    }

    // ---- the number box: full number only while typing, otherwise masked
    var numEl = Q("ad-num");
    function showNum() {
      var n = st.f.number, mask = document.activeElement !== numEl && n.length === 12;
      numEl.dataset.masked = mask ? "1" : "0"; numEl.value = mask ? maskNum(n) : fmt(n);
    }
    numEl.addEventListener("focus", function () { numEl.dataset.masked = "0"; numEl.value = fmt(st.f.number); });
    numEl.addEventListener("blur", showNum);

    // ---- verification panel
    var BADGE = {
      ok: ['bg-green-100 text-green-700', "✓ Matches the card"], near: ['bg-amber-100 text-amber-700', "≈ Almost matches"],
      diff: ['bg-red-100 text-red-700', "✗ Different from card"], empty: ['bg-gray-100 text-gray-500', "Not entered"], nocard: ['bg-gray-100 text-gray-400', "Not read from card"],
    };
    function formVals() { var f = o.getForm ? o.getForm() : {}; return { name: f.name || "", father: f.father || "" }; }
    function rows() {
      var f = formVals();
      return [
        { k: "name", label: "Full name", typed: f.name, card: st.card.name, st: cmpName(f.name, st.card.name) },
        { k: "father", label: "Father / guardian", typed: f.father, card: st.card.father, st: cmpName(f.father, st.card.father) },
        { k: "number", label: "Aadhaar number", typed: maskNum(st.f.number) || fmt(st.f.number), card: maskNum(st.card.number) || fmt(st.card.number), st: cmpNum(st.f.number, st.card.number) },
        { k: "dob", label: "Date of birth", typed: st.f.dob, card: st.card.dob || st.card.yob, st: cmpDob(st.f.dob, st.card) },
      ];
    }
    function verdict() {
      var r = rows(), read = st.read.front || st.read.back;
      if (!read) return "unverified";
      var known = r.filter(function (x) { return x.st !== "nocard"; });
      if (!known.length) return "unverified";
      if (sideCheck().state !== "match") return "partial";                 // front + back must both be read and match first
      return known.every(function (x) { return x.st === "ok"; }) && known.some(function (x) { return x.k === "name"; }) ? "verified" : "partial";
    }
    function paintVerify() {
      paintSide();
      var box = Q("ad-vbox"); if (!box) return;
      var read = st.read.front || st.read.back, v = verdict(), r = rows();
      if (!read) {
        box.innerHTML = '<div class="rounded-lg border border-dashed border-gray-300 bg-gray-50 p-3 text-xs text-gray-500">🛡️ <b>Verification with Aadhaar</b> — add the Aadhaar card picture (right side, above). Name, father name, number and date of birth are then checked against the card automatically — also for details typed by hand.</div>'; return;
      }
      var head = v === "verified" ? ['bg-green-50 border-green-200 text-green-800', "✓ Verified with Aadhaar card"]
        : sideCheck().state !== "match" ? ['bg-amber-50 border-amber-200 text-amber-800', "⚠ Not verified yet — see the front / back check under the pictures"]
        : ['bg-amber-50 border-amber-200 text-amber-800', "⚠ Please check the highlighted details"];
      box.innerHTML = '<div class="rounded-lg border ' + head[0] + ' p-3"><p class="mb-2 text-sm font-bold">🛡️ ' + head[1] + '</p><div class="space-y-1.5">' +
        r.map(function (x) {
          var b = BADGE[x.st];
          return '<div class="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md bg-white/70 px-2 py-1.5 text-xs"><span class="w-28 flex-shrink-0 font-semibold text-gray-700">' + x.label + '</span><span class="rounded-full px-2 py-0.5 text-[10px] font-bold ' + b[0] + '">' + b[1] + "</span>" +
            ((x.st === "diff" || x.st === "near" || x.st === "empty") && x.card ? '<span class="text-gray-500">Card: <b class="text-gray-800">' + esc(x.card) + '</b></span><button type="button" data-use="' + x.k + '" class="ml-auto rounded border border-blue-300 px-2 py-0.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50">Use card value</button>' : "") + "</div>";
        }).join("") + "</div></div>";
      Array.prototype.forEach.call(box.querySelectorAll("[data-use]"), function (b) { b.onclick = function () { useCard(b.getAttribute("data-use")); }; });
    }
    function useCard(k) {
      if (k === "name") o.onFill({ fullName: st.card.name }, true);
      if (k === "father") o.onFill({ parentName: st.card.father }, true);
      if (k === "number") { st.f.number = st.card.number; paintNumber(); showNum(); }
      if (k === "dob") { st.f.dob = st.card.dob || st.card.yob; Q("ad-dob").value = st.f.dob; }
      paintVerify();
    }
    function paintNumber() { var j = judge(st.f.number); Q("ad-num-stat").className = "mt-1 text-xs " + j.cls; Q("ad-num-stat").textContent = j.text; }
    function paintAddr() {
      Q("aa-line").value = st.f.address; Q("aa-city").value = st.f.city;
      geoA.set(st.f.state, st.f.district); pinA && pinA.refresh();
      var pv = st.f.pincode; Q("aa-pin").value = pv; pinA && pinA.refresh();
      if (pv && Q("aa-pin").value !== pv) { Q("aa-unlock").click(); Q("aa-pin").value = pv; pinA.refresh(); }
      if (/^\d{6}$/.test(pv) && !st.f.state && window.IndiaPins) { var rv = IndiaPins.reverse(pv); if (rv) { st.f.state = rv.state; st.f.district = rv.district; geoA.set(rv.state, rv.district); pinA && pinA.refresh(); } }
      
    }
    function paintAll() { showNum(); Q("ad-dob").value = st.f.dob; paintNumber(); paintAddr(); paintVerify(); }

    // ---- steps (1 Upload -> 2 Reading -> 3 Check), lock while reading, "done" banner
    var lockBoxes = [o.addr].concat(o.lock || []);
    lockBoxes.forEach(function (bx) {
      bx.style.position = "relative";
      var ov = document.createElement("div"); ov.className = "aad-lock hidden absolute inset-0 z-10 flex-col items-center justify-center gap-2 rounded-xl bg-white/80 text-blue-700 backdrop-blur-[2px]";
      ov.innerHTML = '<svg class="aad-spin h-8 w-8" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-opacity=".2" stroke-width="3"/><path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg><p class="px-4 text-center text-xs font-bold">⏳ Reading the Aadhaar card… the details open here when it is done</p>';
      bx.appendChild(ov);
    });
    function anyBusy() { return st.sides.front.busy || st.sides.back.busy; }
    function paintFlow() {
      var busy = anyBusy(), read = st.read.front || st.read.back, step = busy ? 1 : read ? 2 : 0;
      lockBoxes.forEach(function (bx) { var ov = bx.querySelector(".aad-lock"); ov.classList.toggle("hidden", !busy); ov.classList.toggle("flex", busy); });
      Q("ad-steps").innerHTML = ["Upload", "Reading", "Check details"].map(function (n, i) {
        var cls = i < step ? "bg-green-100 text-green-700" : i === step ? "bg-blue-600 text-white" : "bg-gray-100 text-gray-400";
        return '<li class="flex items-center gap-1.5"><span class="flex h-5 w-5 items-center justify-center rounded-full text-[10px] ' + cls + '">' + (i < step ? "✓" : i + 1) + '</span><span class="' + (i === step ? "text-gray-800" : "text-gray-400") + '">' + n + "</span></li>" + (i < 2 ? '<li class="h-px w-4 bg-gray-200"></li>' : "");
      }).join("");
      var d = Q("ad-done"); d.classList.toggle("hidden", !(step === 2));
      paintSide();
    }
    function mark(ids) { ids.forEach(function (id) { var e = Q(id); if (e && e.value) e.classList.add(id.indexOf("aa-") === 0 ? "aad-green" : "aad-filled"); }); }
    ["ad-num", "ad-dob", "aa-line", "aa-city", "aa-state", "aa-district", "aa-pin"].forEach(function (id) {
      var e = Q(id); ["input", "change"].forEach(function (ev) { e.addEventListener(ev, function (x) { if (x.isTrusted) { e.classList.remove("aad-filled"); e.classList.remove("aad-green"); } }); });
    });

    // ---- tiles
    function paintTile(side) {
      var t = T(side), s = st.sides[side];
      t.querySelector(".t-ph").classList.toggle("hidden", !!s.preview); t.querySelector(".t-img").classList.toggle("hidden", !s.preview);
      if (s.preview) t.querySelector(".t-img").src = s.preview;
      t.querySelector(".t-scan").classList.toggle("hidden", !s.busy);
      t.querySelector(".t-wait").classList.toggle("hidden", !s.busy); t.querySelector(".t-wait").classList.toggle("flex", !!s.busy);
      t.querySelector(".t-prog").classList.toggle("hidden", !s.busy);
      t.querySelector(".t-bar").style.width = (s.pct || 0) + "%";
      var stepIdx = (s.pct || 0) < 20 ? 0 : (s.pct || 0) < 40 ? 1 : (s.pct || 0) < 92 ? 2 : 3;
      Array.prototype.forEach.call(t.querySelectorAll(".t-steps span"), function (e, i) { e.className = i <= stepIdx ? "text-blue-700" : ""; });
      t.querySelector(".t-badge").classList.toggle("hidden", !st.read[side]);
      t.querySelector(".t-adj").classList.toggle("hidden", !s.src || s.busy); t.querySelector(".t-del").classList.toggle("hidden", !s.preview || s.busy);
      t.querySelector(".t-status").textContent = s.msg || ""; t.querySelector(".t-status").className = "t-status mb-2 min-h-[1.1rem] text-[11px] " + (s.msgCls || "text-gray-500");
    }

    function merge(side, p) {
      var f = st.f, c = st.card;
      if (side === "front") {
        if (p.number && (p.valid || !f.number)) { c.number = p.number; f.number = p.number; }
        if (p.name) { c.name = p.name; f.name = p.name; }
        if (p.dob) { c.dob = p.dob; f.dob = p.dob; } else if (p.yob) { c.yob = p.yob; if (!f.dob) f.dob = p.yob; }
        if (p.careOf && !c.father) { c.father = p.careOf.name; f.father = p.careOf.name; f.rel = p.careOf.rel; }
      } else {
        if (p.number && !f.number) { c.number = p.number; f.number = p.number; }
        if (p.careOf) { c.father = p.careOf.name; f.father = p.careOf.name; f.rel = p.careOf.rel; }
        if (p.address) f.address = p.address; if (p.city) f.city = p.city;
        if (p.state) f.state = p.state; if (p.district) f.district = p.district; if (p.pincode) f.pincode = p.pincode;
        if (p.raw) f.raw = p.raw;
        
      }
      st.read[side] = true; 
      paintAll();
      // the admission form: only EMPTY name / father boxes are filled (what you typed is kept and verified instead)
      var nm = (st.f.name || "").split(" "), last = nm.length > 1 ? nm.pop() : "";
      o.onFill && o.onFill({ fullName: st.f.name, parentName: st.f.father }, false);
      paintVerify();
    }

    async function handle(side, file, manualCanvas) {
      var s = st.sides[side], t0 = Date.now();
      var sd = function () { return st.sides.front === s ? "front" : "back"; };          // which tile this picture sits in right now
      s.num = ""; s.kind = "unknown"; s.pf = s.pb = null;                                   // a new picture: forget what the old one said
      s.busy = true; s.pct = 2; s.msg = "Starting…"; s.msgCls = "text-blue-600"; if (!manualCanvas) s.preview = URL.createObjectURL(file); paintTile(side); paintFlow();
      try {
        var r = await processCard(manualCanvas || file, side, function (m, pct) { s.msg = m; if (pct != null) s.pct = pct; paintTile(sd()); }, !!manualCanvas);
        var parsed = r.parsed;
        var at = sd();
        var okNow = at === "front" ? !!parsed.valid : !!(parsed.pincode || (parsed.careOf && parsed.address));
        s.src = r.src; s.blob = await canvasBlob(r.card, 0.88); s.ref = ""; s.preview = URL.createObjectURL(s.blob); s.pct = 100;
        s.pf = r.pf; s.pb = r.pb; s.kind = sideKind(r.pf, r.pb);
        s.num = at === "front" ? (r.pf.valid ? r.pf.number : "") : (r.pb.number || "");     // only a checksum-valid 12-digit number counts as "read"
        merge(at, parsed);
        var secs = ((Date.now() - t0) / 1000).toFixed(1);
        s.msg = okNow ? "✓ Read in " + secs + " s" + (r.via === "cloud" ? " (cloud)" : "") : "Read only partly — check the details, or use “Adjust corners”."; s.msgCls = okNow ? "text-green-600" : "text-amber-600";
      } catch (e) {
        console.error(e);
        s.msg = "Automatic reading is not available — the picture is saved, please type the details."; s.msgCls = "text-amber-600";
        if (file && file.size) { try { s.src = await fileToCanvas(file, 1400); s.blob = await canvasBlob(s.src, 0.88); } catch (e2) {} }
      }
      s.busy = false; paintTile(sd()); paintVerify(); paintFlow();
      if (!anyBusy()) mark(["ad-num", "ad-dob", "aa-line", "aa-city", "aa-state", "aa-district", "aa-pin"]);
    }

    /** two pictures chosen together but in the wrong order -> swap the tiles instead of failing */
    function fixOrder() {
      var F = st.sides.front, B = st.sides.back;
      if (F.busy || B.busy || !(F.kind === "back" && B.kind === "front")) return;
      st.sides.front = B; st.sides.back = F;
      st.f = { number: "", name: "", father: "", rel: "", dob: "", yob: "", address: "", city: "", district: "", state: "", pincode: "", raw: "" };
      st.card = { name: "", father: "", number: "", dob: "", yob: "" }; st.read = { front: false, back: false };
      ["front", "back"].forEach(function (sd2) {
        var x = st.sides[sd2]; if (!x.pf || !x.pb) return;
        var okNow = sd2 === "front" ? !!x.pf.valid : !!(x.pb.pincode || (x.pb.careOf && x.pb.address));
        x.num = sd2 === "front" ? (x.pf.valid ? x.pf.number : "") : (x.pb.number || "");
        x.msg = okNow ? "✓ Read" : "Read only partly — check the details, or use “Adjust corners”."; x.msgCls = okNow ? "text-green-600" : "text-amber-600";
        merge(sd2, sd2 === "front" ? x.pf : x.pb);
      });
      paintTile("front"); paintTile("back"); paintAll(); paintVerify(); paintFlow();
      note("The two pictures were chosen in the wrong order — front and back were swapped for you.", "info");
    }

    ["front", "back"].forEach(function (side) {
      var t = T(side);
      t.querySelector(".t-cam").onclick = function () { t.querySelector(".t-in-cam").click(); };
      t.querySelector(".t-file").onclick = function () { t.querySelector(".t-in-file").click(); };
      [".t-in-cam", ".t-in-file"].forEach(function (c) { t.querySelector(c).onchange = function (e) {
        var fs = Array.prototype.slice.call(e.target.files); e.target.value = ""; if (!fs.length) return;
        if (fs.length > 1) {                                                                                  // two pictures chosen -> both are read at the same time
          if (fs.length > 2) note("Only two pictures are needed (front and back). The first two were used.", "info");
          Promise.all([handle("front", fs[0]), handle("back", fs[1])]).then(fixOrder);
        } else handle(side, fs[0]);
      }; });
      t.querySelector(".t-adj").onclick = async function () {
        var s = st.sides[side]; if (!s.src) return;
        var r = await scan(s.src, { needConsent: false, noNumber: true, title: "Adjust the corners — " + side }); if (!r || !r.canvas) return;
        handle(side, null, r.canvas);
      };
      t.querySelector(".t-del").onclick = function () {
        st.sides[side] = { blob: null, src: null, ref: "", refBlob: null, busy: false }; st.read[side] = false;
        if (side === "front") { st.card.name = st.card.number = st.card.dob = st.card.yob = ""; if (!st.read.back) st.card.father = ""; }
        paintTile(side); paintVerify(); paintFlow();
      };
    });

    // ---- typing
    Q("ad-num").addEventListener("input", function () { if (numEl.dataset.masked === "1") return; st.f.number = clean(Q("ad-num").value); Q("ad-num").value = fmt(st.f.number); paintNumber(); paintVerify(); });
    Q("ad-dob").addEventListener("input", function (e) {
      var d = e.target.value.replace(/\D/g, "").slice(0, 8), out = d.slice(0, 2) + (d.length > 2 ? "/" + d.slice(2, 4) : "") + (d.length > 4 ? "/" + d.slice(4) : "");
      e.target.value = out; st.f.dob = out; paintVerify();
    });
    (o.watch || []).forEach(function (id) { var e = Q(id); if (e) e.addEventListener("input", paintVerify); });
    var syncPlace = function () { st.f.state = Q("aa-state").value; st.f.district = geoA.district(); pinA && pinA.refresh(); st.f.pincode = Q("aa-pin").value; };
    ["aa-state", "aa-district"].forEach(function (id) { Q(id).addEventListener("change", syncPlace); });
    Q("aa-district-other").addEventListener("input", syncPlace);
    Q("aa-line").addEventListener("input", function (e) { st.f.address = e.target.value; });
    Q("aa-city").addEventListener("input", function (e) { st.f.city = e.target.value; });
    Q("aa-pin").addEventListener("input", function (e) { st.f.pincode = e.target.value.replace(/\D/g, "").slice(0, 6); });
    function permanent() { syncPlace(); return { address: st.f.address, city: st.f.city, state: st.f.state, district: st.f.district, pincode: st.f.pincode }; }
    Q("ad-go").onclick = function () { o.fields.scrollIntoView({ behavior: "smooth", block: "center" }); };
    Q("ad-cons").addEventListener("change", function (e) { st.consent = e.target.checked; });

    // ---- warm-up: load the reader while the admin fills the form, so the first card is read at once
    var ready = Q("ad-ready");
    function setReady(msg, ok) { ready.textContent = msg + (ok && cloud.on ? " + cloud" : ""); ready.className = "rounded-full px-2 py-0.5 text-[10px] font-semibold " + (ok ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"); }
    if (engineReady) setReady("⚡ Reader ready", true);
    else {
      var off = onEngine(function (m, f) { if (f >= 1) { setReady("⚡ Reader ready", true); } else setReady("⚡ Reader loading " + Math.round(f * 100) + "%", false); });
      var warm = function () { loadEngine().then(function (m) { try { m.loadOcr(); } catch (e) {} off(); setReady("⚡ Reader ready", true); }, function () { off(); setReady("Reader offline — type the details", false); }); };
      if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2500 }); else setTimeout(warm, 1200);
    }
    cloudEnabled().then(function (on) { if (on && engineReady) setReady("⚡ Reader ready", true); });
    paintAll(); paintTile("front"); paintTile("back"); paintFlow();

    async function up(side) {
      var s = st.sides[side]; if (!s.blob) return "";
      if (s.ref && s.refBlob === s.blob) return s.ref;
      var fd = new FormData(); fd.append("photo", s.blob, "aadhaar-" + side + ".jpg"); fd.append("side", side);
      var res = await fetch("/api/admin/media/aadhaar-card", { method: "POST", credentials: "include", headers: { "X-CSRF-Token": getCookie("csrf_token") || "" }, body: fd });
      var json; try { json = await res.json(); } catch (e) { throw new Error("Unexpected server response. Please try again."); }
      if (!res.ok || json.success === false) throw new Error(json.message || "Aadhaar photo upload failed");
      s.ref = json.data.url; s.refBlob = s.blob; return s.ref;
    }
    return {
      validate: function () {
        if (st.sides.front.busy || st.sides.back.busy) return "The Aadhaar card is still being read — please wait a few seconds.";
        var j = judge(st.f.number);
        if (st.f.number && j.ok === false) return "The Aadhaar number is not correct. Fix it or clear it (Aadhaar is optional).";
        if (sideCheck().state === "mismatch") return SIDE_MSG.mismatch;
        if (hasAny() && !st.consent) return "Please tick the box under the Aadhaar pictures (details checked + consent), or remove the Aadhaar details.";
        return "";
      },
      upload: async function () { var r = await Promise.all([up("front"), up("back")]); return { front: r[0], back: r[1] }; },
      data: function () {
        var p = permanent();
        return { aadhaarNumber: st.f.number, aadhaarConsent: !!(st.consent && hasAny()),
          aadhaarAddress: hasAny() ? { name: st.f.name, relation: st.f.rel, father: st.f.father, dob: st.f.dob, line: p.address, city: p.city, state: p.state, district: p.district, pincode: p.pincode, verified: verdict() } : null };
      },
      permanentAddress: permanent,
      verdict: verdict,
      refreshVerify: paintVerify,
      busy: function () { return st.sides.front.busy || st.sides.back.busy; },
      sideCheck: function () { var c = sideCheck(); return { state: c.state, message: c.text || "" }; },
    };
  }

  // ---------- student page box (admin view of a student, and the student's own profile) ----------
  function mountCard(root, o) {
    o = o || {};
    var base = o.studentId ? "/admin/students/" + encodeURIComponent(o.studentId) + "/aadhaar" : "/student/aadhaar";
    var shown = null, info = null;
    root.innerHTML = '<div class="p-1 text-sm text-gray-400">Loading…</div>';
    function call(method, body) {
      var h = {}; if (method !== "GET") h["X-CSRF-Token"] = getCookie("csrf_token") || "";
      return fetch("/api" + base + (method === "GET" && body ? body : ""), { method: method, credentials: "include", cache: "no-store", headers: h, body: method === "POST" ? body : undefined })
        .then(function (r) { return r.json().then(function (j) { if (!r.ok || j.success === false) throw new Error(j.message || "Something went wrong"); return j.data; }); });
    }
    function render() {
      var has = info && info.hasAadhaar;
      var numText = !info || !info.hasNumber ? '<span class="text-gray-400">Number not added</span>'
        : '<span class="font-mono text-lg font-semibold tracking-wider">' + esc(shown || info.masked) + "</span>";
      root.innerHTML =
        '<div class="flex flex-wrap items-center gap-3">' + numText +
        (info && info.hasNumber ? '<button type="button" id="ac-show" class="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50">' + (shown ? "Hide" : "Show") + "</button>" : "") + "</div>" +
        (info && (info.cardUrl || info.backUrl) ? '<div class="mt-3 flex flex-wrap gap-3">' + [["cardUrl", "Front"], ["backUrl", "Back"]].map(function (x) { return info[x[0]] ? '<div><a href="' + esc(info[x[0]]) + '" target="_blank" rel="noopener"><img src="' + esc(info[x[0]]) + '" alt="Aadhaar ' + x[1] + '" class="max-h-44 rounded-lg border border-gray-200" /></a><p class="text-[11px] text-gray-400">' + x[1] + "</p></div>" : ""; }).join("") + "</div>" : '<p class="mt-2 text-xs text-gray-400">No card photo.</p>') +
        (info && info.address ? '<div class="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700"><p class="mb-0.5 flex flex-wrap items-center gap-2 text-xs font-semibold text-gray-500">Permanent address (Aadhaar) ' + (info.address.verified === "verified" ? '<span class="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-bold text-green-700">✓ Verified with Aadhaar</span>' : '<span class="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">Not fully verified</span>') + '</p>' + esc([info.address.line, info.address.city, info.address.district, info.address.state, info.address.pincode].filter(Boolean).join(", ")) + (info.address.father || info.address.dob ? '<p class="mt-1 text-xs text-gray-500">' + esc([info.address.father ? (info.address.relation || "S/O") + " " + info.address.father : "", info.address.dob ? "DOB " + info.address.dob : ""].filter(Boolean).join(" · ")) + "</p>" : "") + "</div>" : "") +
        '<div class="mt-3 flex flex-wrap gap-2">' +
        '<button type="button" id="ac-cam" class="rounded-md border border-blue-300 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">📷 ' + (has ? "Update (take photo)" : "Add (take photo)") + "</button>" +
        '<button type="button" id="ac-file" class="rounded-md border border-blue-300 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">📁 ' + (has ? "Update (choose file)" : "Add (choose file)") + "</button>" +
        '<button type="button" id="ac-back" class="rounded-md border border-blue-300 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50">🔄 ' + (info && info.backUrl ? "Update back side" : "Add back side") + "</button>" +
        '<input type="file" id="ac-in-back" accept="image/*" class="hidden" />' +
        '<button type="button" id="ac-type" class="rounded-md border border-gray-300 px-3 py-1.5 text-xs text-gray-700 hover:bg-gray-50">⌨ Type number only</button>' +
        (has ? '<button type="button" id="ac-del" class="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50">🗑 Remove</button>' : "") +
        '<input type="file" id="ac-in-cam" accept="image/*" capture="environment" class="hidden" /><input type="file" id="ac-in-file" accept="image/*" class="hidden" /></div>' +
        '<p class="mt-2 text-[11px] text-gray-400">🔒 Private: only the center admin and the student can see this. Remove erases it for good.</p>';
      var $ = function (id) { return root.querySelector("#" + id); };
      if ($("ac-show")) $("ac-show").onclick = async function () {
        if (shown) { shown = null; return render(); }
        try { var d = await call("GET", "?reveal=1"); shown = d.number || null; render(); } catch (e) { note(e.message, "error"); }
      };
      var go = async function (f) {
        var r = await scan(f, { needConsent: true }); if (!r) return;
        var fd = new FormData(); if (r.blob) fd.append("photo", r.blob, "aadhaar.jpg"); if (r.number) fd.append("number", r.number); fd.append("consent", "1");
        try { info = await call("POST", fd); shown = null; note("Aadhaar saved"); render(); } catch (e) { note(e.message, "error"); }
      };
      $("ac-cam").onclick = function () { $("ac-in-cam").click(); };
      $("ac-file").onclick = function () { $("ac-in-file").click(); };
      ["ac-in-cam", "ac-in-file"].forEach(function (id) { $(id).onchange = function (e) { var f = e.target.files[0]; e.target.value = ""; if (f) go(f); }; });
      $("ac-back").onclick = function () { $("ac-in-back").click(); };
      $("ac-in-back").onchange = async function (e) {
        var f = e.target.files[0]; e.target.value = ""; if (!f) return;
        var r = await scan(f, { noNumber: true }); if (!r || !r.canvas) return;
        var b = await canvasBlob(r.canvas, 0.9), fd = new FormData(); fd.append("photoBack", b, "aadhaar-back.jpg"); fd.append("consent", "1");
        try { info = await call("POST", fd); note("Back side saved"); render(); } catch (er) { note(er.message, "error"); }
      };
      $("ac-type").onclick = function () { go(null); };
      if ($("ac-del")) $("ac-del").onclick = async function () {
        if (!confirm("Remove the Aadhaar number and card photo for good? This cannot be undone.")) return;
        try { info = await call("DELETE"); shown = null; note("Aadhaar removed"); render(); } catch (e) { note(e.message, "error"); }
      };
    }
    call("GET").then(function (d) { info = d; render(); }).catch(function (e) { root.innerHTML = '<p class="text-sm text-red-600">' + esc(e.message) + "</p>"; });
  }

  window.Aadhaar = { loadEngine: loadEngine, toCanvas: fileToCanvas,
    readFront: function (canvas, say) { return processCard(canvas, "front", say || function () {}, true, true); },   // last true = this device only
    scan: scan, mountAdmission: mountAdmission, mountCard: mountCard, valid: valid, verhoeff: verhoeff, format: fmt, clean: clean, mask: maskNum, messages: SIDE_MSG };
})();
