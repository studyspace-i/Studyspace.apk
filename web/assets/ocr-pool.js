/* Study Space — card-reader pool (runs the reader in background workers)
 * ------------------------------------------------------------------------------------------------
 *   OcrPool.supported()                   -> true when this browser can run the reader in a Web Worker
 *   OcrPool.create({base, ver, onProgress, fallback}) -> Promise<engine>
 *
 *  The returned `engine` has the same methods as the old main-thread engine (detectCorners, warpCard, readLines,
 *  readAadhaar, loadOcr), so the rest of the page does not change. `engine.parallel` is true: several pictures are
 *  read at the same time.
 *
 *  - First worker starts at once and loads the reader (files are kept in the browser's Cache Storage after the 1st visit).
 *  - A SECOND worker is started only when work is waiting AND the device looks strong enough (>= 4 CPU threads, >= 4 GB).
 *  - If a worker cannot start or fails, the call is repeated on `opts.fallback()` (the old main-thread engine),
 *    so the page keeps working on old / limited browsers.
 *  - Nothing here talks to the server except the static reader files.
 */
(function (root) {
  "use strict";
  var WORKER_URL = "/assets/ocr-worker.js";

  function supported() {
    try {
      return typeof Worker !== "undefined" && typeof OffscreenCanvas !== "undefined" && typeof createImageBitmap === "function" && typeof caches !== "undefined" && !!(new OffscreenCanvas(1, 1).getContext("2d"));
    } catch (e) { return false; }
  }
  /** ONE reader by default. A 2nd (about +300 MB, but front + back are then read at the same moment) only on a roomy computer:
   *  not a touch phone / tablet, >= 8 CPU threads and >= 8 GB (browsers that hide the memory size: >= 8 threads).
   *  A centre can force the number with  window.AADHAAR_MAX_WORKERS = 1 | 2  (set before aadhaar.js loads). */
  function maxWorkers() {
    var forced = parseInt(root.AADHAAR_MAX_WORKERS, 10);
    if (forced === 1 || forced === 2) return forced;
    var cpu = navigator.hardwareConcurrency || 2, mem = navigator.deviceMemory, touch = false;
    try { touch = !!(root.matchMedia && root.matchMedia("(pointer: coarse)").matches); } catch (e) {}
    return !touch && cpu >= 8 && (mem === undefined || mem >= 8) ? 2 : 1;
  }

  function create(opts) {
    opts = opts || {};
    var base = opts.base || "/assets/ocr/", ver = opts.ver || "1", max = maxWorkers();
    var jobTimeout = opts.jobTimeout || 60000, startTimeout = opts.startTimeout || 180000;   // a worker that goes silent (e.g. killed by a low-memory phone) never freezes an admission
    var slots = [], queue = [], seq = 0, dead = false, fallbackP = null;
    var say = function (msg, frac) { try { opts.onProgress && opts.onProgress(msg, frac); } catch (e) {} };

    function useFallback() {
      if (!opts.fallback) return Promise.reject(new Error("The card reader could not start"));
      return fallbackP || (fallbackP = opts.fallback());
    }

    function spawn(isFirst) {
      var slot = { w: null, busy: false, ready: false, pending: {}, failed: false };
      slots.push(slot);
      slot.w = new Worker(WORKER_URL + (opts.workerVer ? "?v=" + opts.workerVer : ""), { type: "module" });
      slot.w.onmessage = function (e) {
        var m = e.data || {};
        if (m.type === "progress") { if (isFirst) say(m.msg, m.frac * 0.8); return; }
        var p = slot.pending[m.id]; if (!p) return; delete slot.pending[m.id];
        m.ok ? p.res(m.result) : p.rej(new Error(m.error || "reader error"));
      };
      slot.w.onerror = function (e) { e && e.preventDefault && e.preventDefault(); fail(slot, new Error("The background reader stopped")); };
      slot.w.onmessageerror = function () { fail(slot, new Error("The background reader sent an unreadable answer")); };
      slot.ready = rawCall(slot, "init", { base: base, ver: ver }, null, startTimeout).then(function () {
        if (isFirst) say("Starting text reader…", 0.85);
        return rawCall(slot, "warm", {}, null, startTimeout);
      }).then(function () { slot.isReady = true; if (isFirst) say("Card reader ready", 1); pump(); return true; });
      slot.ready.catch(function (err) { fail(slot, err); });
      return slot;
    }

    function fail(slot, err) {
      if (slot.failed) return; slot.failed = true;
      Object.keys(slot.pending).forEach(function (k) { slot.pending[k].rej(err); }); slot.pending = {};
      try { slot.w.terminate(); } catch (e) {}
      slots = slots.filter(function (s) { return s !== slot; });
      if (!slots.length) dead = true;
      pump();
    }

    function rawCall(slot, op, payload, transfer, timeoutMs) {
      return new Promise(function (res, rej) {
        var id = ++seq, timer = null;
        var done = function (fn) { return function (v) { clearTimeout(timer); fn(v); }; };
        slot.pending[id] = { res: done(res), rej: done(rej) };
        if (timeoutMs) timer = setTimeout(function () { fail(slot, new Error("The background reader did not answer in time")); }, timeoutMs);
        try { slot.w.postMessage(Object.assign({ id: id, op: op }, payload), transfer || []); }
        catch (e) { clearTimeout(timer); delete slot.pending[id]; rej(e); }
      });
    }

    function pump() {
      if (dead) { while (queue.length) queue.shift().fallbackRun(); return; }
      for (var i = 0; i < slots.length && queue.length; i++) {
        var s = slots[i];
        if (!s.isReady || s.busy) continue;
        run(s, queue.shift());
      }
      var starting = slots.filter(function (s) { return !s.isReady; }).length;
      if (queue.length > starting && slots.length < max && slots[0] && slots[0].isReady) spawn(false);   // never while the 1st is still downloading         // work is waiting and the device can take one more reader
    }

    function run(slot, job) {
      slot.busy = true;
      rawCall(slot, job.op, job.payload, job.transfer, jobTimeout).then(job.res, function (err) {
        // a failed picture-read is retried once on the old engine, so one bad worker never blocks an admission
        job.fallbackRun(err);
      }).then(function () { slot.busy = false; pump(); });
    }

    function exec(op, makePayload, onFallback) {
      return new Promise(function (res, rej) {
        makePayload().then(function (pt) {
          var job = { op: op, payload: pt.payload, transfer: pt.transfer, res: res };
          job.fallbackRun = function (err) {
            if (err) console.warn("Background reader failed, using the page reader:", err.message);
            useFallback().then(onFallback).then(res, rej);
          };
          queue.push(job); pump();
        }, rej);
      });
    }

    function toBitmap(src) { return createImageBitmap(src); }
    function bitmapToCanvas(bmp) {
      var c = document.createElement("canvas"); c.width = bmp.width; c.height = bmp.height; c.getContext("2d").drawImage(bmp, 0, 0); if (bmp.close) bmp.close(); return c;
    }

    var engine = {
      parallel: true,
      detectCorners: function (src) {
        return exec("corners", function () { return toBitmap(src).then(function (b) { return { payload: { bitmap: b }, transfer: [b] }; }); },
          function (fb) { return fb.detectCorners(src); });
      },
      warpCard: function (src, corners, width) {
        return exec("warp", function () { return toBitmap(src).then(function (b) { return { payload: { bitmap: b, corners: corners, width: width }, transfer: [b] }; }); },
          function (fb) { return fb.warpCard(src, corners, width); }).then(function (r) { return r && r.bitmap ? bitmapToCanvas(r.bitmap) : r; });
      },
      readLines: function (canvas) {
        return exec("lines", function () { return toBitmap(canvas).then(function (b) { return { payload: { bitmap: b }, transfer: [b] }; }); },
          function (fb) { return fb.readLines(canvas); });
      },
      readAadhaar: function (canvas) {
        return exec("aadhaar", function () { return toBitmap(canvas).then(function (b) { return { payload: { bitmap: b }, transfer: [b] }; }); },
          function (fb) { return fb.readAadhaar(canvas); });
      },
      /** "get ready": called while the form is being filled. Also starts the 2nd reader (from the browser's cache, no download) on a strong device,
       *  so front + back are then read at the same moment. */
      loadOcr: function () {
        if (!dead && slots.length < max && slots[0] && slots[0].isReady) spawn(false);
        return slots[0] ? slots[0].ready : Promise.resolve(true);
      },
      terminate: function () { slots.forEach(function (s) { try { s.w.terminate(); } catch (e) {} }); slots = []; dead = true; },
    };

    // the first worker must come up, otherwise the caller falls back to the page reader before showing "ready"
    var first = spawn(true);
    return first.ready.then(function () { return engine; });
  }

  root.OcrPool = { supported: supported, create: create };
})(window);
