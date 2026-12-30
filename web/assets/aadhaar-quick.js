/* Library sign-up: compact crop popup + background card reading.
   Reuses the reader in aadhaar.js (same OCR, same Web Worker). The photo never leaves the device.
   AadhaarQuick.crop(file) -> Promise<{src, corners} | null>
   AadhaarQuick.read(shot, say) -> Promise<{number, valid, name}> */
(function () {
  "use strict";
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }
  function rotate(c) {
    var o = document.createElement("canvas"); o.width = c.height; o.height = c.width;
    var x = o.getContext("2d"); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return o;
  }
  function whole(c) {
    var x = c.width * 0.02, y = c.height * 0.02;
    return [{ x: x, y: y }, { x: c.width - x, y: y }, { x: c.width - x, y: c.height - y }, { x: x, y: c.height - y }];
  }

  async function crop(file) {
    var src = await window.Aadhaar.toCanvas(file, 1600);
    return new Promise(function (resolve) {
      var corners = whole(src), touched = false, run = 0, lastFocus = document.activeElement;
      var back = el("div", "cr-back"), box = el("div", "cr-box");
      box.setAttribute("role", "dialog"); box.setAttribute("aria-modal", "true"); box.setAttribute("aria-label", "Crop your Aadhaar card");
      var head = el("div", "cr-head"), title = el("b", "", "Crop your card"), hint = el("span", "", "Drag a corner, or the middle to move.");
      head.append(title, hint);
      var area = el("div", "cr-area"), stage = el("div", "cr-stage"), loupe = el("canvas", "cr-loupe");
      loupe.width = loupe.height = 120;
      var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), shade = document.createElementNS(NS, "path"), poly = document.createElementNS(NS, "polygon");
      svg.setAttribute("preserveAspectRatio", "none"); shade.setAttribute("class", "cr-shade"); shade.setAttribute("fill-rule", "evenodd"); poly.setAttribute("class", "cr-poly");
      svg.append(shade, poly);
      var handles = ["Top left", "Top right", "Bottom right", "Bottom left"].map(function (n) { var b = el("button", "cr-dot"); b.type = "button"; b.setAttribute("aria-label", n + " corner"); return b; });
      var foot = el("div", "cr-foot"), bCancel = el("button", "cr-btn", "Cancel"), bRot = el("button", "cr-btn", "Rotate"), bFull = el("button", "cr-btn", "Whole photo"), bOk = el("button", "cr-btn go", "Use this crop");
      [bCancel, bRot, bFull, bOk].forEach(function (b) { b.type = "button"; });
      foot.append(bCancel, bRot, bFull, bOk);
      area.append(stage); box.append(head, area, foot, loupe); back.append(box); document.body.append(back);
      document.body.style.overflow = "hidden";

      function place() {
        var w = src.width, h = src.height;
        var pts = corners.map(function (p) { return p.x + "," + p.y; }).join(" ");
        svg.setAttribute("viewBox", "0 0 " + w + " " + h); poly.setAttribute("points", pts);
        shade.setAttribute("d", "M0 0H" + w + "V" + h + "H0Z M" + corners.map(function (p) { return p.x + " " + p.y; }).join(" L") + "Z");
        handles.forEach(function (d, i) { d.style.left = corners[i].x / w * 100 + "%"; d.style.top = corners[i].y / h * 100 + "%"; });
      }
      function fit() {   // the whole picture and the buttons are always on screen, no scrolling
        var s = Math.min((area.clientWidth - 28) / src.width, (window.innerHeight * 0.92 - head.offsetHeight - foot.offsetHeight - 30) / src.height);
        stage.style.width = Math.round(src.width * s) + "px"; stage.style.height = Math.round(src.height * s) + "px";
      }
      function show() { stage.textContent = ""; stage.append(src, svg); handles.forEach(function (d) { stage.append(d); }); fit(); place(); }
      async function auto() {
        var mine = ++run;
        try {
          var engine = await window.Aadhaar.loadEngine(), c = await engine.detectCorners(src);
          if (c && !touched && mine === run && back.isConnected) { corners = c; place(); hint.textContent = "Card found. Adjust only if needed."; }
        } catch (e) { /* manual crop still works */ }
      }
      function point(e) { var r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * src.width, y: (e.clientY - r.top) / r.height * src.height }; }
      function clamp(p) { return { x: Math.max(0, Math.min(src.width, p.x)), y: Math.max(0, Math.min(src.height, p.y)) }; }
      function magnify(p, e) {
        var x = loupe.getContext("2d"), r = box.getBoundingClientRect();
        x.clearRect(0, 0, 120, 120); x.drawImage(src, p.x - 40, p.y - 40, 80, 80, 0, 0, 120, 120);
        x.strokeStyle = "#047857"; x.beginPath(); x.moveTo(60, 45); x.lineTo(60, 75); x.moveTo(45, 60); x.lineTo(75, 60); x.stroke();
        loupe.style.display = "block"; loupe.style.left = (e.clientX - r.left < r.width / 2 ? r.width - 132 : 12) + "px";
      }
      var drag = null;
      stage.addEventListener("pointerdown", function (e) {
        var i = handles.indexOf(e.target), p = point(e);
        drag = { i: i, from: p, start: corners.map(function (c) { return { x: c.x, y: c.y }; }) };
        touched = true; stage.setPointerCapture(e.pointerId); e.preventDefault();
      });
      stage.addEventListener("pointermove", function (e) {
        if (!drag) return; var p = point(e);
        if (drag.i >= 0) { corners[drag.i] = clamp(p); magnify(corners[drag.i], e); }
        else {
          var xs = drag.start.map(function (c) { return c.x; }), ys = drag.start.map(function (c) { return c.y; });
          var dx = Math.max(-Math.min.apply(null, xs), Math.min(src.width - Math.max.apply(null, xs), p.x - drag.from.x));
          var dy = Math.max(-Math.min.apply(null, ys), Math.min(src.height - Math.max.apply(null, ys), p.y - drag.from.y));
          corners = drag.start.map(function (c) { return { x: c.x + dx, y: c.y + dy }; });
        }
        place();
      });
      stage.addEventListener("pointerup", end); stage.addEventListener("pointercancel", end);
      function end() { drag = null; loupe.style.display = "none"; }
      handles.forEach(function (d, i) {
        d.addEventListener("keydown", function (e) {
          var k = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!k) return;
          var s = src.width / 200; touched = true; corners[i] = clamp({ x: corners[i].x + k[0] * s, y: corners[i].y + k[1] * s }); place(); e.preventDefault();
        });
      });
      function close(v) {
        run++; window.removeEventListener("resize", fit); document.removeEventListener("keydown", key);
        back.remove(); document.body.style.overflow = ""; if (lastFocus && lastFocus.focus) lastFocus.focus(); resolve(v);
      }
      function key(e) {
        if (e.key === "Escape") close(null);
        if (e.key === "Tab") {   // keep focus inside the popup
          var f = Array.prototype.slice.call(box.querySelectorAll("button")), i = f.indexOf(document.activeElement);
          f[(i + (e.shiftKey ? f.length - 1 : 1)) % f.length].focus(); e.preventDefault();
        }
      }
      document.addEventListener("keydown", key); window.addEventListener("resize", fit);
      bCancel.onclick = function () { close(null); };
      bOk.onclick = function () { close({ src: src, corners: corners }); };
      bFull.onclick = function () { touched = true; corners = whole(src); place(); };
      bRot.onclick = function () { src = rotate(src); corners = whole(src); touched = false; show(); auto(); };
      show(); bOk.focus(); auto();
    });
  }

  async function read(shot, say) {
    var engine = await window.Aadhaar.loadEngine(say);
    var card = await engine.warpCard(shot.src, shot.corners);
    var r = await window.Aadhaar.readFront(card, say);
    if (!r.pf.valid) r = await window.Aadhaar.readFront(shot.src, say);   // crop cut something off: try the whole photo
    return { number: r.pf.valid ? r.pf.number : "", valid: r.pf.valid, name: r.pf.name || "" };
  }

  window.AadhaarQuick = { crop: crop, read: read };
})();
