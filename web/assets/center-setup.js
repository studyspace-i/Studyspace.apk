// Study Space — centre sign-up helpers: owner mobile / Aadhaar checks + the seats-&-shifts editor.
// Used by create-center.html (through signup.js). Rules mirror api/src/CenterAccount.php — the server checks again.
(function () {
  "use strict";

  // ---------- owner mobile ----------
  function cleanMobile(raw) {
    let d = String(raw || "").replace(/\D+/g, "");
    if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
    else if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
    return d;
  }
  const mobileOk = (raw) => /^[6-9]\d{9}$/.test(cleanMobile(raw));

  // ---------- Aadhaar (12 digits, not 0/1 first, Verhoeff checksum) ----------
  const D = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
  const P = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
  function verhoeff(num) {
    let c = 0;
    String(num).split("").reverse().forEach((ch, i) => { c = D[c][P[i % 8][+ch]]; });
    return c === 0;
  }
  const cleanAadhaar = (raw) => String(raw || "").replace(/\D+/g, "");
  /** returns "" when fine, else the message to show */
  function aadhaarProblem(raw) {
    const n = cleanAadhaar(raw);
    if (!n) return "Aadhaar number is required to verify your study centre";
    if (n.length !== 12) return "Aadhaar number must have exactly 12 digits";
    if (n[0] === "0" || n[0] === "1") return "A real Aadhaar number never starts with 0 or 1";
    if (!verhoeff(n)) return "This Aadhaar number is not correct — please check every digit";
    return "";
  }
  /** keeps the box as  1234 5678 9012  while typing */
  function bindAadhaarBox(input) {
    input.addEventListener("input", () => {
      const n = cleanAadhaar(input.value).slice(0, 12);
      input.value = n.replace(/(\d{4})(?=\d)/g, "$1 ");
    });
  }
  function bindMobileBox(input) {
    input.addEventListener("input", () => { input.value = String(input.value).replace(/\D+/g, "").slice(0, 10); });
  }

  // ---------- seats + shifts editor ----------
  const STARTERS = [
    { name: "Morning", start: "06:00", end: "11:00", price: 250, active: true },
    { name: "Afternoon", start: "11:00", end: "16:00", price: 250, active: true },
    { name: "Evening", start: "16:00", end: "21:00", price: 250, active: true },
  ];
  const MAX_SHIFTS = 12;

  function el(tag, attrs, kids) {
    const n = document.createElement(tag);
    Object.entries(attrs || {}).forEach(([k, v]) => {
      if (k === "class") n.className = v; else if (k === "text") n.textContent = v; else if (v === true) n.setAttribute(k, ""); else if (v !== false && v != null) n.setAttribute(k, v);
    });
    (kids || []).forEach((c) => n.appendChild(c));
    return n;
  }

  /**
   * mountShifts(host, {onChange}) -> { validate(), getShifts(), activeCount() }
   * Three starter shifts are shown; the owner edits name / time / price, switches shifts on or off, adds or removes shifts.
   */
  function mountShifts(host, opts) {
    opts = opts || {};
    let rows = STARTERS.map((s) => Object.assign({}, s));
    const list = el("div", { class: "cs-list", role: "list" });
    const addBtn = el("button", { type: "button", class: "cs-add", text: "+ Add another shift" });
    const sum = el("p", { class: "cs-sum", "aria-live": "polite" });
    host.append(list, addBtn, sum);

    const changed = () => { opts.onChange && opts.onChange(); };

    function draw() {
      list.textContent = "";
      rows.forEach((r, i) => {
        const name = el("input", { type: "text", class: "cs-in cs-name", maxlength: "100", placeholder: "Shift name", "aria-label": "Shift " + (i + 1) + " name" });
        name.value = r.name;
        const start = el("input", { type: "time", class: "cs-in", "aria-label": "Shift " + (i + 1) + " start time" }); start.value = r.start;
        const end = el("input", { type: "time", class: "cs-in", "aria-label": "Shift " + (i + 1) + " end time" }); end.value = r.end;
        const price = el("input", { type: "number", class: "cs-in cs-price", min: "0", max: "1000000", step: "1", inputmode: "numeric", placeholder: "0", "aria-label": "Shift " + (i + 1) + " monthly price" });
        price.value = r.price === "" ? "" : r.price;
        const on = el("input", { type: "checkbox", "aria-label": "Shift " + (i + 1) + " active" }); on.checked = !!r.active;
        const tog = el("label", { class: "cs-tog", title: "Active shifts can be given to students" }, [on, el("span", { class: "cs-knob" }), el("em", { text: "Active" })]);
        const del = el("button", { type: "button", class: "cs-del", title: "Remove this shift", "aria-label": "Remove shift " + (i + 1), text: "✕" });
        if (rows.length <= 1) del.disabled = true;

        name.addEventListener("input", () => { r.name = name.value; row.classList.remove("bad"); changed(); });
        start.addEventListener("input", () => { r.start = start.value; row.classList.remove("bad"); changed(); });
        end.addEventListener("input", () => { r.end = end.value; row.classList.remove("bad"); changed(); });
        price.addEventListener("input", () => { r.price = price.value === "" ? "" : Number(price.value); row.classList.remove("bad"); changed(); });
        on.addEventListener("change", () => { r.active = on.checked; row.classList.toggle("off", !r.active); summary(); changed(); });
        del.addEventListener("click", () => { rows.splice(i, 1); draw(); changed(); });

        const row = el("div", { class: "cs-row" + (r.active ? "" : " off"), role: "listitem" }, [
          el("div", { class: "cs-c cs-c-name" }, [el("small", { text: "Shift name" }), name]),
          el("div", { class: "cs-c" }, [el("small", { text: "From" }), start]),
          el("div", { class: "cs-c" }, [el("small", { text: "To" }), end]),
          el("div", { class: "cs-c cs-c-price" }, [el("small", { text: "Price / month (₹)" }), price]),
          el("div", { class: "cs-c cs-c-act" }, [tog, del]),
        ]);
        list.appendChild(row);
      });
      addBtn.disabled = rows.length >= MAX_SHIFTS;
      summary();
    }

    function summary() {
      const act = rows.filter((r) => r.active).length;
      sum.textContent = rows.length + " shift" + (rows.length === 1 ? "" : "s") + " · " + act + " active — you can add, switch off or change prices any time from Shifts.";
    }

    addBtn.addEventListener("click", () => {
      if (rows.length >= MAX_SHIFTS) return;
      rows.push({ name: "", start: "21:00", end: "23:00", price: "", active: true });
      draw();
      const last = list.querySelector(".cs-row:last-child .cs-name");
      last && last.focus();
      changed();
    });

    function problem() {
      const seen = new Set();
      let active = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i], rowEl = list.children[i], n = String(r.name || "").trim().replace(/\s+/g, " ");
        const fail = (m) => { rowEl && rowEl.classList.add("bad"); return m; };
        if (n.length < 2) return { msg: fail("Shift " + (i + 1) + ": enter a name"), row: rowEl };
        if (seen.has(n.toLowerCase())) return { msg: fail("Two shifts are called “" + n + "” — give each its own name"), row: rowEl };
        seen.add(n.toLowerCase());
        if (!/^\d\d:\d\d$/.test(r.start) || !/^\d\d:\d\d$/.test(r.end)) return { msg: fail("“" + n + "”: choose the start and end time"), row: rowEl };
        if (r.start === r.end) return { msg: fail("“" + n + "”: start and end time cannot be the same"), row: rowEl };
        if (r.price === "" || !isFinite(r.price) || r.price < 0 || r.price > 1000000) return { msg: fail("“" + n + "”: enter the monthly price"), row: rowEl };
        if (r.active) active++;
      }
      if (!rows.length) return { msg: "Add at least one shift", row: null };
      if (active < 1) return { msg: "Keep at least one shift active", row: null };
      return null;
    }

    draw();
    return {
      /** "" when OK, otherwise the message to show; also scrolls to the bad row */
      validate() {
        const p = problem();
        if (!p) return "";
        p.row && p.row.scrollIntoView && p.row.scrollIntoView({ block: "center", behavior: "smooth" });
        return p.msg;
      },
      getShifts() {
        return rows.map((r) => ({ name: String(r.name).trim().replace(/\s+/g, " "), start: r.start, end: r.end, price: Number(r.price), active: !!r.active }));
      },
      activeCount() { return rows.filter((r) => r.active).length; },
      count() { return rows.length; },
    };
  }

  window.CenterSetup = { cleanMobile, mobileOk, cleanAadhaar, aadhaarProblem, verhoeff, bindAadhaarBox, bindMobileBox, mountShifts, STARTERS };
})();
