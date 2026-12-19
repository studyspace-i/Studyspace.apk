/* Study Space — Aadhaar card scanner + boxes
 * ------------------------------------------------------------------------------------------------
 *  Reading the card happens INSIDE the browser (PaddleOCR PP-OCRv4 models through ONNX Runtime + OpenCV).
 *  The picture is never sent to any OCR / third-party service. It goes only to YOUR server, which stores it
 *  PRIVATELY in ImageDB. Files for the reader live in /assets/ocr/ (cut in 4 MB pieces, see manifest.json).
 *
 *  Aadhaar.mountField(el)           -> the "Aadhaar Card" section of Admit Student   (.validate() .upload() .data())
 *  Aadhaar.mountCard(el, {studentId}) -> the box on the student page (admin) ; without studentId = the student's own box
 *  Aadhaar.scan(file|null, {needConsent}) -> opens the corner editor + number check, resolves {blob, number, valid, consent} | null
 */
(function () {
  "use strict";
  var OCR_BASE = "/assets/ocr/", VER = "2";

  // ---------- number helpers ----------
  var D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  var P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(n) { var c = 0, a = String(n).split("").reverse(); for (var i = 0; i < a.length; i++) c = D[c][P[i % 8][+a[i]]]; return c === 0; }
  function clean(s) { return String(s || "").replace(/\D+/g, "").slice(0, 12); }
  function valid(n) { return /^[2-9]\d{11}$/.test(n) && verhoeff(n); }
  function fmt(n) { return clean(n).replace(/(\d{4})(?=\d)/g, "$1 "); }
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
  var enginePromise = null;
  function loadEngine(setStatus) {
    if (enginePromise) return enginePromise;
    enginePromise = (async function () {
      var man = await (await fetch(OCR_BASE + "manifest.json?v=" + VER, { cache: "no-cache" })).json();
      var total = 0, done = 0, urls = {};
      Object.keys(man).forEach(function (k) { total += man[k].size; });
      for (var k in man) {
        var chunks = [];
        for (var i = 0; i < man[k].parts.length; i++) {
          var r = await fetch(OCR_BASE + man[k].parts[i] + "?v=" + VER, { cache: "force-cache" });
          if (!r.ok) throw new Error("Reader file missing: " + man[k].parts[i]);
          var b = await r.arrayBuffer();
          chunks.push(b); done += b.byteLength;
          setStatus && setStatus("Preparing the card reader… " + Math.round(done * 100 / total) + "%  (only the first time)");
        }
        urls[k] = URL.createObjectURL(new Blob(chunks, { type: man[k].type }));
      }
      var mod = await import(urls.engine);
      mod.configure({ base: OCR_BASE, urls: { det: urls.det, rec: urls.rec, dict: urls.dict, wasmMjs: urls.wasmMjs, wasmWasm: urls.wasmWasm } });
      return mod;
    })();
    enginePromise.catch(function () { enginePromise = null; });
    return enginePromise;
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
  var queue = Promise.resolve();
  function enqueue(fn) { var p = queue.then(fn, fn); queue = p.catch(function () {}); return p; }

  function rotateCanvas(c, deg) {
    var o = document.createElement("canvas"), r = deg % 180 !== 0;
    o.width = r ? c.height : c.width; o.height = r ? c.width : c.height;
    var x = o.getContext("2d"); x.translate(o.width / 2, o.height / 2); x.rotate(deg * Math.PI / 180); x.drawImage(c, -c.width / 2, -c.height / 2);
    return o;
  }

  /** The whole background job for ONE picture: corners -> straighten -> read text -> pick out the fields. */
  async function processCard(file, side, say, straight) {
    var engine = await loadEngine(say);
    var src = file.getContext ? file : await fileToCanvas(file, 1800);
    say("Finding the card…");
    var corners = null; try { corners = straight ? null : await engine.detectCorners(src); } catch (e) { console.warn(e); }
    var card = corners ? await engine.warpCard(src, corners) : src;
    var best = null;
    var score = function (p) { return side === "front" ? (p.valid ? 100 : 0) + (p.name ? 10 : 0) + (p.dob ? 5 : 0) : (p.pincode ? 50 : 0) + (p.careOf ? 20 : 0) + (p.address ? 10 : 0); };
    var rots = [0, 180, 90, 270];
    for (var i = 0; i < rots.length; i++) {
      var c = rots[i] ? rotateCanvas(card, rots[i]) : card;
      say(i ? "Turning the card to read it…" : "Reading the " + side + " of the card…");
      var lines = await engine.readLines(c);
      var parsed = side === "front" ? AadhaarParse.front(lines) : AadhaarParse.back(lines);
      var sc = score(parsed);
      if (!best || sc > best.sc) best = { sc: sc, parsed: parsed, card: c, lines: lines };
      if (side === "front" ? parsed.valid : (parsed.pincode && parsed.careOf)) break;      // good enough, stop turning
      if (i === 0 && lines.length < 3) continue;
    }
    return { src: src, corners: corners, card: best.card, parsed: best.parsed, ok: best.sc >= (side === "front" ? 100 : 30) };
  }

  // ---------- Admit Student: front / back tiles (right of the photo) + details section (bottom) ----------
  function mountAdmission(o) {
    var st = {
      sides: { front: { blob: null, src: null, ref: "", refBlob: null, busy: false }, back: { blob: null, src: null, ref: "", refBlob: null, busy: false } },
      f: { number: "", name: "", father: "", rel: "", address: "", city: "", district: "", state: "", pincode: "" }, checked: false, consent: false,
    };
    var btn = "rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 w-full text-left";
    function tile(side, title) {
      return '<div class="rounded-xl border border-gray-200 p-3" data-side="' + side + '">' +
        '<p class="mb-2 text-xs font-semibold text-gray-600">' + title + '</p>' +
        '<div class="relative mb-2 flex aspect-[1.586/1] w-full items-center justify-center overflow-hidden rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 text-gray-400">' +
        '<span class="t-ph px-2 text-center text-xs">No picture</span><img class="t-img hidden h-full w-full object-cover" alt="Aadhaar ' + side + '" />' +
        '<div class="t-busy absolute inset-0 hidden items-center justify-center bg-white/70 text-xs font-medium text-blue-700"><span class="animate-pulse">Reading…</span></div></div>' +
        '<p class="t-status mb-2 min-h-[1.1rem] text-[11px] text-gray-500"></p>' +
        '<div class="flex flex-col gap-1.5">' +
        '<button type="button" class="t-cam ' + btn + '">📷 Take Photo</button><button type="button" class="t-file ' + btn + '">📁 Choose File</button>' +
        '<button type="button" class="t-adj hidden ' + btn + '">✂️ Adjust corners</button><button type="button" class="t-del hidden px-1 text-left text-sm text-red-600 hover:underline">Remove</button>' +
        '<input type="file" accept="image/*" capture="environment" class="t-in-cam hidden" /><input type="file" accept="image/*" class="t-in-file hidden" /></div></div>';
    }
    o.tiles.innerHTML =
      '<h2 class="mb-1 text-sm font-semibold text-gray-700">Aadhaar Card <span class="font-normal text-gray-400">(optional)</span></h2>' +
      '<p class="mb-3 text-xs text-gray-400">Add the <b>front</b> and <b>back</b> of the card. The corners are found, the card is straightened and the text is read <b>in the background</b> — name, father\'s name, address and the 12-digit number are filled in for you. Stored <b>privately</b>: only you and the student can see it.</p>' +
      '<div class="grid grid-cols-2 gap-3">' + tile("front", "Front side") + tile("back", "Back side") + "</div>";

    o.details.innerHTML =
      '<h2 class="mb-1 text-sm font-semibold text-gray-700">🪪 Aadhaar Details <span class="font-normal text-gray-400">(optional)</span></h2>' +
      '<p id="ad-banner" class="mb-3 rounded-md bg-gray-50 px-3 py-2 text-xs text-gray-500">Add the Aadhaar card pictures above — the details appear here automatically. You can also type them yourself.</p>' +
      '<div class="grid gap-3 sm:grid-cols-2">' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">Aadhaar number</label><input id="ad-num" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="XXXX XXXX XXXX" class="w-full rounded-md border border-gray-300 px-3 py-2 text-base font-semibold tracking-widest focus:border-blue-500 focus:outline-none" /><p id="ad-num-stat" class="mt-1 text-xs"></p></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">Name on card</label><input id="ad-name" maxlength="120" class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" /></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">Father / guardian name <span id="ad-rel" class="text-gray-400"></span></label><input id="ad-father" maxlength="120" class="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none" /></div>' +
      '</div>' +
      '<div class="mt-3 flex flex-wrap items-center gap-2"><button type="button" id="ad-apply" class="rounded-md border border-blue-300 px-3 py-1.5 text-sm font-medium text-blue-700 hover:bg-blue-50">⬆ Fill student name &amp; father from these details</button><span class="text-[11px] text-gray-400">Filled automatically; this button fills them again.</span></div>' +
      '<label class="mt-4 flex items-start gap-2 text-sm text-gray-700"><input type="checkbox" id="ad-checked" class="mt-0.5" /><span><b>I have checked</b> the details above and the filled admission form against the Aadhaar card.</span></label>' +
      '<label class="mt-2 flex items-start gap-2 text-xs text-gray-600"><input type="checkbox" id="ad-cons" class="mt-0.5" /><span>The Aadhaar holder agrees that the study center keeps this card and number for admission records. Only the center admin and the student can see it; it can be removed any time.</span></label>';


    var inpc = "w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none bg-white";
    if (o.addr) o.addr.innerHTML =
      '<h3 class="mb-1 text-sm font-semibold text-gray-700">🪪 Aadhaar Card <span class="font-normal text-gray-400">— address on the card (home / permanent)</span></h3>' +
      '<p class="mb-3 text-xs text-gray-400">Filled from the back of the Aadhaar card. This can be different from the address above, where the student lives now. Check it against the card.</p>' +
      '<div class="grid grid-cols-2 gap-3">' +
      '<div class="col-span-2"><label class="mb-1 block text-xs font-medium text-gray-600">Address line</label><input id="aa-line" maxlength="300" class="' + inpc + '" /></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">City / Village</label><input id="aa-city" maxlength="100" class="' + inpc + '" /></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">State / UT</label><select id="aa-state" class="' + inpc + '"></select></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">District</label><select id="aa-district" class="' + inpc + '"></select><input id="aa-district-other" maxlength="100" placeholder="Type district name" class="mt-1 hidden ' + inpc + '" /></div>' +
      '<div><label class="mb-1 block text-xs font-medium text-gray-600">Pincode</label><input id="aa-pin" inputmode="numeric" maxlength="6" placeholder="6-digit" class="' + inpc + '" /><p id="aa-hint" class="mt-1 text-[11px] text-gray-400"></p><button type="button" id="aa-unlock" class="hidden text-[11px] text-blue-600 hover:underline">My pincode starts differently</button></div>' +
      '</div>' +
      '<div class="mt-3"><button type="button" id="aa-copy" class="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50">⬆ Student lives at this address too — copy to the address above</button></div>';
    var A = function (id) { return o.addr ? o.addr.querySelector("#" + id) : null; };
    var geoA = null, pinA = null;
    if (o.addr && window.IndiaGeo) {
      geoA = IndiaGeo.bind({ state: A("aa-state"), district: A("aa-district"), other: A("aa-district-other") });
      if (window.IndiaPins) pinA = IndiaPins.bindPincode({ input: A("aa-pin"), hint: A("aa-hint"), unlock: A("aa-unlock") }, function () { return { state: A("aa-state").value, district: geoA.district() }; });
      var syncPlace = function () { st.f.state = A("aa-state").value; st.f.district = geoA.district(); pinA && pinA.refresh(); st.f.pincode = A("aa-pin").value; };
      ["aa-state", "aa-district"].forEach(function (id) { A(id).addEventListener("change", syncPlace); });
      A("aa-district-other").addEventListener("input", syncPlace);
      A("aa-line").addEventListener("input", function (e) { st.f.address = e.target.value; });
      A("aa-city").addEventListener("input", function (e) { st.f.city = e.target.value; });
      A("aa-pin").addEventListener("input", function (e) { st.f.pincode = e.target.value.replace(/\D/g, "").slice(0, 6); });
      A("aa-copy").onclick = function () { syncPlace(); o.onCopyAddress && o.onCopyAddress({ address: st.f.address, city: st.f.city, state: st.f.state, district: st.f.district, pincode: st.f.pincode }); note("Copied to the main address", "success"); };
    }

    var T = function (side) { return o.tiles.querySelector('[data-side="' + side + '"]'); };
    var Q = function (id) { return o.details.querySelector("#" + id); };
    function hasAny() { return !!(st.f.number || st.sides.front.blob || st.sides.back.blob); }
    function paintNumber() { var j = judge(st.f.number); Q("ad-num-stat").className = "mt-1 text-xs " + j.cls; Q("ad-num-stat").textContent = j.text; }
    function paintFields() {
      Q("ad-num").value = fmt(st.f.number); Q("ad-name").value = st.f.name; Q("ad-father").value = st.f.father; Q("ad-rel").textContent = st.f.rel ? "(" + st.f.rel + ")" : "";
      if (geoA) {
        A("aa-line").value = st.f.address; A("aa-city").value = st.f.city;
        geoA.set(st.f.state, st.f.district); pinA && pinA.refresh();
        var pv = st.f.pincode; A("aa-pin").value = pv; pinA && pinA.refresh();
        if (pv && A("aa-pin").value !== pv) { A("aa-unlock").click(); A("aa-pin").value = pv; pinA.refresh(); }
        if (/^\d{6}$/.test(pv) && !st.f.state && window.IndiaPins) { var rv = IndiaPins.reverse(pv); if (rv) { st.f.state = rv.state; st.f.district = rv.district; geoA.set(rv.state, rv.district); pinA.refresh(); } }
      }
      paintNumber();
    }
    function banner(msg, cls) { var b = Q("ad-banner"); b.className = "mb-3 rounded-md px-3 py-2 text-xs " + (cls || "bg-gray-50 text-gray-500"); b.textContent = msg; }
    function applyToForm(force) {
      var first = st.f.name.split(" "), last = first.length > 1 ? first.pop() : "";
      o.onFill && o.onFill({ firstName: first.join(" "), lastName: last, parentName: st.f.father }, !!force);
    }

    function paintTile(side) {
      var t = T(side), s = st.sides[side];
      t.querySelector(".t-ph").classList.toggle("hidden", !!s.preview); t.querySelector(".t-img").classList.toggle("hidden", !s.preview);
      if (s.preview) t.querySelector(".t-img").src = s.preview;
      t.querySelector(".t-busy").classList.toggle("hidden", !s.busy); t.querySelector(".t-busy").classList.toggle("flex", !!s.busy);
      t.querySelector(".t-adj").classList.toggle("hidden", !s.src || s.busy); t.querySelector(".t-del").classList.toggle("hidden", !s.preview || s.busy);
      t.querySelector(".t-status").textContent = s.msg || ""; t.querySelector(".t-status").className = "t-status mb-2 min-h-[1.1rem] text-[11px] " + (s.msgCls || "text-gray-500");
    }

    function merge(side, p) {
      var f = st.f;
      if (side === "front") {
        if (p.number && (p.valid || !f.number)) f.number = p.number;
        if (p.name) f.name = p.name;
        if (p.careOf && !f.father) { f.father = p.careOf.name; f.rel = p.careOf.rel; }
      } else {
        if (p.number && !f.number) f.number = p.number;
        if (p.careOf) { f.father = p.careOf.name; f.rel = p.careOf.rel; }
        if (p.address) f.address = p.address; if (p.city) f.city = p.city;
        if (p.state) f.state = p.state; if (p.district) f.district = p.district; if (p.pincode) f.pincode = p.pincode;
      }
      paintFields(); applyToForm(false);
    }

    async function handle(side, file, manualCanvas) {
      var s = st.sides[side];
      s.busy = true; s.msg = "Starting…"; s.msgCls = "text-blue-600"; if (!manualCanvas) { s.preview = URL.createObjectURL(file); } paintTile(side);
      banner("Reading the " + side + " of the card in the background — you can keep filling the form.", "bg-blue-50 text-blue-700");
      try {
        var r = await enqueue(function () { return processCard(manualCanvas || file, side, function (m) { s.msg = m; paintTile(side); }, !!manualCanvas); });
        s.src = r.src; s.blob = await canvasBlob(r.card, 0.9); s.ref = ""; s.preview = URL.createObjectURL(s.blob);
        merge(side, r.parsed);
        s.msg = r.ok ? "✓ Card read" : "Could not read everything — check the details below or use “Adjust corners”."; s.msgCls = r.ok ? "text-green-600" : "text-amber-600";
        banner(r.ok ? "✓ Details were filled from the " + side + " of the card. Please check them against the card." : "The " + side + " was read only partly. Check every field below (or press “Adjust corners” on the picture).", r.ok ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-700");
      } catch (e) {
        console.error(e);
        s.blob = s.blob || (file && file.size ? file : null); s.msg = "The card reader could not start. The picture is saved — please type the details below."; s.msgCls = "text-amber-600";
        banner("Automatic reading is not available right now. Please type the Aadhaar details yourself.", "bg-amber-50 text-amber-700");
        if (!s.src && file && file.size) { try { s.src = await fileToCanvas(file, 1800); } catch (e2) {} if (s.src && !s.blob) s.blob = await canvasBlob(s.src, 0.9); }
      }
      s.busy = false; paintTile(side);
    }

    ["front", "back"].forEach(function (side) {
      var t = T(side);
      t.querySelector(".t-cam").onclick = function () { t.querySelector(".t-in-cam").click(); };
      t.querySelector(".t-file").onclick = function () { t.querySelector(".t-in-file").click(); };
      [".t-in-cam", ".t-in-file"].forEach(function (c) { t.querySelector(c).onchange = function (e) { var f = e.target.files[0]; e.target.value = ""; if (f) handle(side, f); }; });
      t.querySelector(".t-adj").onclick = async function () {              // manual corners, then read again
        var s = st.sides[side]; if (!s.src) return;
        var r = await scan(s.src, { needConsent: false, noNumber: true, title: "Adjust the corners — " + side }); if (!r || !r.canvas) return;
        handle(side, null, r.canvas);
      };
      t.querySelector(".t-del").onclick = function () { st.sides[side] = { blob: null, src: null, ref: "", refBlob: null, busy: false }; paintTile(side); };
    });

    var upd = function () { st.f.number = clean(Q("ad-num").value); Q("ad-num").value = fmt(st.f.number); paintNumber(); };
    Q("ad-num").addEventListener("input", upd);
    Q("ad-name").addEventListener("input", function (e) { st.f.name = e.target.value; applyToForm(false); });
    Q("ad-father").addEventListener("input", function (e) { st.f.father = e.target.value; applyToForm(false); });
    Q("ad-apply").onclick = function () { applyToForm(true); note("Name and father filled from the Aadhaar details", "success"); };
    Q("ad-checked").addEventListener("change", function (e) { st.checked = e.target.checked; });
    Q("ad-cons").addEventListener("change", function (e) { st.consent = e.target.checked; });
    paintFields(); paintTile("front"); paintTile("back");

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
      /** "" when fine, else a message for the admin */
      validate: function () {
        if (st.sides.front.busy || st.sides.back.busy) return "The Aadhaar card is still being read — please wait a few seconds.";
        var j = judge(st.f.number);
        if (st.f.number && j.ok === false) return "The Aadhaar number is not correct. Fix it or clear it (Aadhaar is optional).";
        if (hasAny() && !st.checked) return "Please tick “I have checked the details” in the Aadhaar Details section.";
        if (hasAny() && !st.consent) return "Please tick the Aadhaar consent box (or remove the Aadhaar details).";
        return "";
      },
      upload: async function () { return { front: await up("front"), back: await up("back") }; },
      data: function () { return { aadhaarNumber: st.f.number, aadhaarConsent: !!(st.consent && hasAny()), aadhaarAddress: hasAny() ? { name: st.f.name, relation: st.f.rel, father: st.f.father, line: st.f.address, city: st.f.city, state: st.f.state, district: st.f.district, pincode: st.f.pincode } : null }; },
      busy: function () { return st.sides.front.busy || st.sides.back.busy; },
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
        (info && info.address ? '<div class="mt-3 rounded-lg bg-gray-50 p-3 text-sm text-gray-700"><p class="mb-0.5 text-xs font-semibold text-gray-500">Aadhaar address (home)</p>' + esc([info.address.line, info.address.city, info.address.district, info.address.state, info.address.pincode].filter(Boolean).join(", ")) + (info.address.father ? '<p class="mt-1 text-xs text-gray-500">' + esc((info.address.relation || "S/O") + " " + info.address.father) + "</p>" : "") + "</div>" : "") +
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

  window.Aadhaar = { scan: scan, mountAdmission: mountAdmission, mountCard: mountCard, valid: valid, verhoeff: verhoeff, format: fmt, clean: clean };
})();
