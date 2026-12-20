/* Study Space — card-reader Web Worker
 * ------------------------------------------------------------------------------------------------
 *  Runs the PaddleOCR + OpenCV engine (the files in /assets/ocr/) INSIDE A WEB WORKER, so reading a card
 *  never freezes the page. Everything happens on the student's / admin's own device — nothing is sent anywhere.
 *
 *  The engine bundle was built for the main thread (it calls document.createElement("canvas"), toDataURL, ...).
 *  Instead of rebuilding it, this worker (1) provides tiny stand-ins for those browser objects backed by
 *  OffscreenCanvas, and (2) applies two exact-match patches to the engine text. If any patch does not match
 *  (a different engine file), the worker refuses to start and the page falls back to the main-thread engine,
 *  so a wrong file can never produce wrong results.
 *
 *  Messages in : {id, op, ...}   op = init | warm | corners | warp | lines | aadhaar | ping
 *  Messages out: {id, ok:true, result} | {id, ok:false, error} | {type:"progress", frac, msg}
 */
"use strict";

// ---------- stand-ins for the browser objects the engine expects ----------
var OC = self.OffscreenCanvas;
if (OC) {
  self.window = self;                              // makes OpenCV / ORT pick their browser code path
  self.HTMLCanvasElement = OC;                      // `canvas instanceof HTMLCanvasElement` is true for OffscreenCanvas
  self.HTMLImageElement = self.HTMLImageElement || function HTMLImageElement() {};   // never an instance here
  self.document = {
    currentScript: null, title: "",
    createElement: function (tag) {
      if (String(tag).toLowerCase() === "canvas") return new OC(1, 1);
      return { style: {}, setAttribute: function () {}, appendChild: function () {}, addEventListener: function () {}, relList: { supports: function () { return false; } } };
    },
    getElementById: function () { return null; },
    addEventListener: function () {}, removeEventListener: function () {},
    getElementsByTagName: function () { return []; },
    head: { appendChild: function () {} }, body: { appendChild: function () {} },
  };
}

var CACHE_PREFIX = "ss-ocr-";
var engine = null, loading = null, blobUrls = null;

function send(m, transfer) { self.postMessage(m, transfer || []); }
function progress(frac, msg) { send({ type: "progress", frac: frac, msg: msg }); }

// ---------- file loading: Cache Storage first (survives browser cache clean-ups), then the network ----------
async function getBuf(url, cacheName) {
  var cache = null;
  try { cache = await caches.open(cacheName); var hit = await cache.match(url); if (hit) return await hit.arrayBuffer(); } catch (e) { cache = null; }
  var r = await fetch(url, { cache: "force-cache" });
  if (!r.ok) throw new Error("Reader file missing: " + url.split("?")[0].split("/").pop());
  if (cache) { try { await cache.put(url, r.clone()); } catch (e) {} }
  return await r.arrayBuffer();
}
async function dropOldCaches(keep) {
  try { var keys = await caches.keys(); await Promise.all(keys.filter(function (k) { return k.indexOf(CACHE_PREFIX) === 0 && k !== keep; }).map(function (k) { return caches.delete(k); })); } catch (e) {}
}

function patchEngine(src) {
  // 1) the engine hands the picture to the text reader as a PNG data-URL (needs a real <canvas>). A worker passes the raw pixels instead.
  var edits = [
    ['C.detect(A.toDataURL("image/png"))', "C.detect(A)", "readLines"],
    ['let Q=A.toDataURL("image/png"),o=', "let Q=A,o=", "readAadhaar"],
  ];
  edits.forEach(function (e) {
    var first = src.indexOf(e[0]);
    if (first < 0 || src.indexOf(e[0], first + 1) >= 0) throw new Error("engine file does not match the worker (" + e[2] + ")");
    src = src.replace(e[0], function () { return e[1]; });
  });
  return src;
}

async function init(msg) {
  if (engine) return true;
  if (loading) return loading;
  loading = (async function () {
    if (!OC || typeof createImageBitmap !== "function") throw new Error("This browser cannot run the reader in the background");
    var base = msg.base, ver = msg.ver, cacheName = CACHE_PREFIX + ver;
    dropOldCaches(cacheName);
    progress(0, "Preparing the card reader…");
    var man = await (await fetch(base + "manifest.json?v=" + ver, { cache: "no-cache" })).json();
    var total = 0, done = 0, bufs = {};
    Object.keys(man).forEach(function (k) { total += man[k].size; });
    await Promise.all(Object.keys(man).map(async function (k) {
      bufs[k] = await Promise.all(man[k].parts.map(async function (p) {
        var b = await getBuf(base + p + "?v=" + ver, cacheName); done += b.byteLength;
        progress(done / total * 0.9, "Preparing the card reader… " + Math.round(done * 90 / total) + "%");
        return b;
      }));
    }));
    var blobUrl = function (k, text) { return URL.createObjectURL(new Blob(text ? [text] : bufs[k], { type: man[k].type })); };
    var engineText = patchEngine(new TextDecoder("utf-8").decode(await new Blob(bufs.engine).arrayBuffer()));
    var urls = { det: blobUrl("det"), rec: blobUrl("rec"), dict: blobUrl("dict"), wasmMjs: blobUrl("wasmMjs"), wasmWasm: blobUrl("wasmWasm") };
    var engUrl = URL.createObjectURL(new Blob([engineText], { type: "text/javascript" }));
    engineText = null; bufs = null; blobUrls = { engine: engUrl, det: urls.det, rec: urls.rec, dict: urls.dict };
    progress(0.93, "Starting the card reader…");
    var mod = await import(engUrl);
    mod.configure({ base: base, urls: urls });
    engine = mod;
    progress(1, "Card reader ready");
    return true;
  })();
  loading.catch(function () { loading = null; });
  return loading;
}

// ---------- picture helpers ----------
function bmpToCanvas(bmp) {
  var c = new OC(bmp.width, bmp.height); c.getContext("2d").drawImage(bmp, 0, 0); bmp.close && bmp.close(); return c;
}
function canvasToImageData(c) { return c.getContext("2d").getImageData(0, 0, c.width, c.height); }

var handlers = {
  init: async function (m) { await init(m); return true; },
  warm: async function () {
    await engine.loadOcr(function () {});
    if (blobUrls) { Object.keys(blobUrls).forEach(function (k) { try { URL.revokeObjectURL(blobUrls[k]); } catch (e) {} }); blobUrls = null; }   // the models now live inside the reader; free the copies
    return true;
  },
  ping: async function () { return true; },
  corners: async function (m) { return await engine.detectCorners(bmpToCanvas(m.bitmap)); },
  warp: async function (m) {
    var card = await engine.warpCard(bmpToCanvas(m.bitmap), m.corners, m.width);
    var bmp = await createImageBitmap(card);
    return { bitmap: bmp, __transfer: [bmp] };
  },
  lines: async function (m) { return await engine.readLines(canvasToImageData(bmpToCanvas(m.bitmap)), function () {}); },
  aadhaar: async function (m) { return await engine.readAadhaar(canvasToImageData(bmpToCanvas(m.bitmap)), function () {}); },
};

self.onmessage = async function (e) {
  var m = e.data || {}, h = handlers[m.op];
  if (!h) { send({ id: m.id, ok: false, error: "unknown op" }); return; }
  try {
    if (m.op !== "init" && m.op !== "ping" && !engine) await init(m);
    var res = await h(m), tr = null;
    if (res && res.__transfer) { tr = res.__transfer; delete res.__transfer; }
    send({ id: m.id, ok: true, result: res }, tr);
  } catch (err) {
    send({ id: m.id, ok: false, error: String(err && err.message || err) });
  }
};
