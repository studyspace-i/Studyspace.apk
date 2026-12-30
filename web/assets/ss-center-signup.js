/* Library sign-up (5 steps). API: POST /auth/register -> /auth/verify-registration-otp -> /auth/complete-registration */
(function () {
  "use strict";
  var $ = SS.$, esc = SS.esc;
  var FACILITIES = ["Wi-Fi","AC","CCTV","Drinking water","Power backup","Lockers","Parking","Library books","Newspapers","Discussion room","Girls only section","Open 24 hours"];
  var COPY = [
    "Tell students where to find you.",
    "A real person runs every library.",
    "Check your email.",
    "Lock your account.",
    "We build your seat map from this number.",
  ];
  var step = 1, token = "", sentTo = "", otp = null, gpsPos = null, resendAt = 0, resendTimer = null;
  var shifts = [
    { name: "Morning", start: "06:00", end: "11:00", price: 250, active: true },
    { name: "Afternoon", start: "11:00", end: "16:00", price: 250, active: true },
    { name: "Evening", start: "16:00", end: "21:00", price: 250, active: true },
  ];
  var facs = {};
  var colors = ["#fbbf24", "#34d399", "#93c5fd", "#f9a8d4", "#c4b5fd", "#fdba74", "#a7f3d0", "#fde68a"];

  $("brand").innerHTML = SS.brand("Library");
  var geo = IndiaGeo.bind({ state: $("state"), district: $("district"), other: $("district-other") });
  geo.set("Bihar");
  var pinBind = IndiaPins.bindPincode({ input: $("pin"), hint: $("pin-hint"), unlock: $("pin-unlock") },
    function () { return { state: $("state").value, district: geo.district() }; });
  function placeChanged() { $("dist-other").classList.toggle("hidden", $("district").value !== IndiaGeo.OTHER); $("district-other").classList.remove("hidden"); if ($("district").value === IndiaGeo.OTHER) $("district-other").focus(); $("pin").value = ""; pinBind.refresh(); renderLive(); }
  ["state", "district"].forEach(function (id) { $(id).addEventListener("change", placeChanged); });
  $("district-other").addEventListener("input", function () { pinBind.refresh(); renderLive(); });
  SS.wireEyes();
  primeCsrf();
  SS.redirectIfSignedIn();
  (function () { var q = new URLSearchParams(location.search).get("email"); if (q) $("email").value = q; })();

  /* ---------- live preview ---------- */
  /* one line each: shrink long text a little before cutting it with … */
  function fit(node, max, min) {
    node.style.fontSize = max + "px";
    for (var s = max; s > min && node.scrollWidth > node.clientWidth; s--) node.style.fontSize = (s - 1) + "px";
    node.title = node.textContent;
  }
  function priv(id, value) { var r = $(id); r.classList.toggle("hidden", !value); r.lastElementChild.textContent = value || ""; if (value) fit(r.lastElementChild, 13.5, 11); }
  function renderLive() {
    var name = $("name").value.trim(), city = $("city").value.trim(), addr = $("addr").value.trim(), dist = geo.district(), pin = $("pin").value;
    $("lv-name").textContent = name || "Your library name";
    $("lv-av").textContent = SS.initial(name || "S");
    var parts = [addr, city, dist && dist.toLowerCase() !== city.toLowerCase() ? dist : ""].filter(Boolean);
    if (parts.length) parts.push($("state").value + (pin.length === 6 ? " " + pin : ""));
    $("lv-sub").textContent = parts.filter(Boolean).join(", ") || "Add your address";
    var owner = $("owner").value.trim(), mob = SS.mobile($("mobile").value), mail = $("email").value.trim(), aad = SS.digits($("aad").value);
    var shown = mob.length === 10 ? "+91 " + SS.fmtMobile(mob) : "", pub = $("showphone").checked;
    var good = aad.length === 12 && /^[2-9]/.test(aad) && verhoeff(aad);
    $("lv-priv").classList.toggle("hidden", !(owner || shown || mail || good));
    priv("pr-owner", owner); priv("pr-mobile", pub ? "" : shown); priv("pr-email", mail); priv("pr-aad", good ? "XXXX XXXX " + aad.slice(8) + " ✓" : "");
    fit($("lv-name"), 21, 14);
    var n = Number($("seats").value) || 0, act = shifts.filter(function (s) { return s.active; });
    var chips = [];
    if (step >= 5 && n) chips.push('<span class="chip ok">' + n + " seats</span>");
    if (step >= 5 && act.length) chips.push('<span class="chip">' + act.length + " shift" + (act.length > 1 ? "s" : "") + '</span><span class="chip">From ' + SS.rupee(Math.min.apply(null, act.map(function (s) { return s.price; }))) + "</span>");
    if (pub && shown) chips.push('<span class="chip">📞 ' + shown + "</span>");
    Object.keys(facs).filter(function (k) { return facs[k]; }).slice(0, 3).forEach(function (f) { chips.push('<span class="chip">' + esc(f) + "</span>"); });
    chips.push(step >= 5 ? '<span class="chip ok">Accepting requests</span>' : '<span class="chip warn">Not listed yet</span>');
    $("lv-chips").innerHTML = chips.join("");
  }
  ["name", "addr", "city", "pin", "owner", "mobile", "email", "aad"].forEach(function (id) { $(id).addEventListener("input", renderLive); });
  $("showphone").addEventListener("change", renderLive);

  function renderSeats() {
    var n = Math.max(0, Math.min(500, Number($("seats").value) || 0)), show = Math.min(n, 60), h = "";
    for (var i = 1; i <= show; i++) h += '<i style="animation-delay:' + Math.min(i * 8, 400) + 'ms">' + i + "</i>";
    if (n > show) h += '<i class="more">+' + (n - show) + " more</i>";
    $("sp-grid").innerHTML = h; $("sp-n").textContent = n;
  }
  function mins(t) { var p = t.split(":"); return (+p[0]) * 60 + (+p[1]); }
  function renderTimeline() {
    $("tl-rows").innerHTML = shifts.filter(function (s) { return s.active && s.start && s.end; }).map(function (s, i) {
      var a = mins(s.start), b = mins(s.end), c = colors[i % colors.length];
      var seg = function (x, y) { return '<i style="left:' + (x / 14.4) + "%;width:" + Math.max(0.8, (y - x) / 14.4) + "%;background:" + c + '"></i>'; };
      var bars = b > a ? seg(a, b) : seg(a, 1440) + seg(0, b);
      return '<div style="font-size:11px;margin-top:8px;opacity:.9">' + esc(s.name) + '</div><div class="tl-track" style="height:10px;margin:3px 0 0">' + bars + "</div>";
    }).join("");
  }

  /* ---------- navigation ---------- */
  var ORDER = ["f1", "f2", "f3", "f5", "f4"];   // library, owner, email code, password, seats + shifts
  function go(n) {
    step = n;
    ORDER.forEach(function (id, i) { $(id).classList.toggle("hidden", i + 1 !== n); });
    $("done").classList.add("hidden"); $("head").classList.remove("hidden");
    $("kick").textContent = "Step " + n + " of 5"; $("bar").style.width = (n / 5 * 100) + "%";
    $("side-h").textContent = COPY[n - 1];
    $("s4-graphics").classList.toggle("hidden", n !== 5);
    if (n === 5) { renderSeats(); renderTimeline(); }
    renderLive(); window.scrollTo({ top: 0, behavior: "smooth" });
    var first = $(ORDER[n - 1]).querySelector("input:not([type=checkbox]):not([type=file]),select"); if (first && n !== 3) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
    if (n === 3 && otp) setTimeout(function () { otp.focus(); }, 80);
  }
  document.querySelectorAll("[data-back]").forEach(function (b) { b.addEventListener("click", function () { go(step === 4 ? 2 : step - 1); }); });   // from the password page, skip the used code box

  /* ---------- lock after the email code is verified ---------- */
  var verified = false;
  function lock(email, ids) {
    verified = email;
    $("email").readOnly = email;
    ["mobile", "aad"].forEach(function (id) { $(id).readOnly = ids; });
    $("aad-scan").disabled = ids;
    $("send").querySelector(".lbl").textContent = email ? "Continue" : "Send verification code";
  }

  /* ---------- step 1 ---------- */
  $("gps").addEventListener("click", function () {
    if (!navigator.geolocation) { SS.toast("This browser cannot share a position.", "error"); return; }
    $("gps").textContent = "Getting position…";
    navigator.geolocation.getCurrentPosition(function (p) {
      gpsPos = { latitude: +p.coords.latitude.toFixed(7), longitude: +p.coords.longitude.toFixed(7) };
      $("gps").textContent = "Save my exact position"; $("gps-ok").classList.remove("hidden");
    }, function () { $("gps").textContent = "Save my exact position"; SS.toast("Could not get your position. You can skip this.", "error"); }, { enableHighAccuracy: true, timeout: 12000 });
  });
  $("f1").addEventListener("submit", function (e) {
    e.preventDefault();
    var bad = false;
    function chk(g, ok, m) { SS.err($(g), ok ? "" : m); if (!ok) bad = true; }
    chk("g-name", $("name").value.trim().length >= 2, "Enter the library or study centre name");
    chk("g-addr", $("addr").value.trim().length >= 3, "Enter the address (house, street, landmark)");
    chk("g-city", $("city").value.trim().length >= 2, "Enter the city or town");
    chk("g-state", !!$("state").value, "Select the state");
    chk("g-dist", geo.district().length >= 2, "Select the district");
    chk("g-pin", /^\d{6}$/.test($("pin").value.trim()), "Enter a 6-digit PIN code");
    if (!bad) go(2);
  });

  /* ---------- step 2 ---------- */
  $("mobile").addEventListener("input", function () { $("mobile").value = SS.fmtMobile($("mobile").value); });
  SS.dupCheck("email", "g-email", "email", SS.validEmail);
  SS.dupCheck("mobile", "g-mobile", "ownerPhone", SS.validMobile);
  SS.dupCheck("aad", "g-aad", "aadhaar", function (v) { return SS.digits(v).length === 12; });
  function aadFmt(v) { return SS.digits(v).slice(0, 12).replace(/(\d{4})(?=\d)/g, "$1 "); }
  function verhoeff(n) {
    var d = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
    var p = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
    var c = 0, a = n.split("").reverse(); for (var i = 0; i < a.length; i++) c = d[c][p[i % 8][+a[i]]]; return c === 0;
  }
  function aadState() {
    var n = SS.digits($("aad").value), h = $("aad-hint");
    if (!n) { h.textContent = "12 digits"; h.style.color = ""; return false; }
    if (n.length < 12) { h.textContent = n.length + " of 12 digits"; h.style.color = "#b45309"; return false; }
    if (!/^[2-9]/.test(n) || !verhoeff(n)) { h.textContent = "Check every digit"; h.style.color = "var(--red)"; return false; }
    h.textContent = "✓ Valid number"; h.style.color = "var(--green)"; return true;
  }
  $("aad").addEventListener("input", function () { $("aad").value = aadFmt($("aad").value); aadState(); });
  /* ---------- card photo: crop popup, then reading in the background ---------- */
  function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = function () { s.remove(); rej(new Error(src)); }; document.head.appendChild(s); }); }
  var scanReady = null, job = 0, reading = false;
  function ensureScanner() {   // the reader is big, so it starts only when the owner asks for it
    if (!scanReady) {
      scanReady = loadScript("/assets/aadhaar-parse.js?v=2").then(function () { return loadScript("/assets/aadhaar.js?v=10"); }).then(function () { return loadScript("/assets/aadhaar-quick.js?v=1"); });
      scanReady.then(function () { window.Aadhaar.loadEngine().catch(function () {}); }, function () { scanReady = null; });
    }
    return scanReady;
  }
  function card(state, title, sub) {
    $("upl").dataset.state = state; $("upl-t").textContent = title; $("upl-s").textContent = sub;
    $("upl-ic").textContent = state === "ok" ? "✓" : state === "fail" ? "!" : "⬆";
    $("aad-scan").textContent = state === "idle" ? "Choose" : "Change";
  }
  function sameName(a, b) {
    var w = function (s) { return String(s).toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(Boolean); }, x = w(a), y = w(b);
    if (!x.length || !y.length) return false;
    if (x.join("") === y.join("")) return true;   // the reader sometimes drops the space
    var s = x.length < y.length ? x : y, l = s === x ? y : x;
    return s.length >= Math.min(2, l.length) && s.every(function (t) { return l.indexOf(t) > -1; });
  }
  var cardFile = null;
  async function sendCard() {
    if (!cardFile) return;
    try {
      var fd = new FormData(); fd.append("photo", cardFile);
      var t = (document.cookie.match(/(?:^|; )csrf_token=([^;]*)/) || [])[1] || "";
      var res = await fetch("/api/admin/center/owner-id-image", { method: "POST", credentials: "include", headers: { "X-CSRF-Token": decodeURIComponent(t) }, body: fd });
      if (!res.ok) throw 0;
      cardFile = null;
    } catch (e) { SS.toast("Library created, but the card photo was not saved. Add it in Settings > Owner & ID.", "error"); }
  }
  async function useFile(f) {
    if (!f || $("aad").readOnly) return;
    if (!/^image\//.test(f.type)) { SS.toast("Choose a photo (JPG or PNG) of your card.", "error"); return; }
    var mine, shot;
    cardFile = f;
    try { await ensureScanner(); shot = await window.AadhaarQuick.crop(f); }
    catch (e) { SS.toast("Could not open this photo. Type the number instead.", "error"); return; }
    if (!shot) return;
    mine = ++job; reading = true;
    var typed = SS.digits($("aad").value);
    card("reading", "Reading…", "Keep filling the form");
    try {
      var r = await window.AadhaarQuick.read(shot, function (m) { if (mine === job) $("upl-s").textContent = m; });
      if (mine !== job) return;
      var now = SS.digits($("aad").value);
      if (!r.valid) card("fail", "Not readable", "Use a sharper photo or type it");
      else if (now && now !== typed && now !== r.number) card("fail", "Numbers differ", "Check what you typed");
      else {
        $("aad").value = aadFmt(r.number); aadState(); SS.err($("g-aad"), "");
        if (!$("owner").value.trim() && /\s/.test(r.name)) $("owner").value = r.name;   // a one-word reading may be two names stuck together
        card("ok", "Card read", sameName($("owner").value, r.name) ? "Name matches" : $("owner").value.trim() ? "Check your name" : "Now type your name");
        renderLive(); if (step !== 2) SS.toast("Aadhaar number read from your card", "ok");
      }
    } catch (e) { if (mine === job) card("fail", "Reader unavailable", "Type the number"); }
    if (mine === job) reading = false;
  }
  $("aad-scan").addEventListener("click", function () { ensureScanner().catch(function () {}); $("aad-file").click(); });
  $("aad-file").addEventListener("change", function () { var f = $("aad-file").files[0]; $("aad-file").value = ""; useFile(f); });
  ["dragover", "dragleave", "drop"].forEach(function (ev) {
    $("upl").addEventListener(ev, function (e) { e.preventDefault(); $("upl").classList.toggle("drag", ev === "dragover"); if (ev === "drop") useFile(e.dataTransfer.files[0]); });
  });
  $("aad").addEventListener("input", function () { if ($("upl").dataset.state === "ok") card("idle", "Upload card", "Front side"); });

  $("f2").addEventListener("submit", async function (e) {
    e.preventDefault();
    var bad = false;
    function chk(g, ok, m) { SS.err($(g), ok ? "" : m); if (!ok) bad = true; }
    chk("g-owner", $("owner").value.trim().length >= 2, "Enter the owner's full name");
    chk("g-mobile", SS.validMobile($("mobile").value), "Enter a valid 10-digit mobile number");
    chk("g-email", SS.validEmail($("email").value.trim()), "Enter a valid email address");
    ["g-email", "g-mobile", "g-aad"].forEach(function (g) { var t = $(g) && $(g).dataset.taken; if (t) chk(g, false, t); });
    chk("g-aad", aadState(), "Enter a valid 12-digit Aadhaar number");
    if (!$("aad-ok").checked) { SS.toast("Please tick the Aadhaar consent box to continue", "error"); bad = true; }
    if (reading && !SS.digits($("aad").value)) SS.toast("Still reading your card. One moment.");
    if (bad) return;
    if (verified) { lock(true, true); go(4); return; }
    await sendCode($("send"));
  });
  async function sendCode(btn) {
    SS.loading(btn, true);
    try {
      await api("/auth/register", { method: "POST", body: { signupVersion: 2, accountType: "center", fullName: $("owner").value.trim(), email: $("email").value.trim(), libraryName: $("name").value.trim() } });
      sentTo = $("email").value.trim().toLowerCase(); $("otp-to").textContent = sentTo;
      if (!otp) otp = SSOtp.mount($("otp"), { onComplete: verifyCode, onVerified: function () {
        lock(true, true); $("f3").classList.add("leaving");
        setTimeout(function () { $("f3").classList.remove("leaving"); if (step === 3) go(4); }, 380);
      } }); else otp.clear();
      startCooldown(45); go(3);
    } catch (err) {
      if (/already registered|sign in/i.test(err.message)) SS.err($("g-email"), err.message); else if (/mobile/i.test(err.message)) SS.err($("g-mobile"), err.message);
      SS.toast(err.message, "error");
    } finally { SS.loading(btn, false); }
  }
  async function verifyCode(code) {
    try {
      var r = await api("/auth/verify-registration-otp", { method: "POST", body: { email: sentTo, otp: code } });
      token = (r.data && r.data.completionToken) || ""; return { ok: !!token, message: token ? "" : "Could not verify. Try again." };
    } catch (e) { return { ok: false, message: e.message }; }
  }
  function startCooldown(sec) {
    resendAt = Date.now() + sec * 1000; clearInterval(resendTimer);
    var b = $("resend"); b.disabled = true;
    resendTimer = setInterval(function () { var s = Math.ceil((resendAt - Date.now()) / 1000); if (s <= 0) { clearInterval(resendTimer); b.disabled = false; b.textContent = "Resend code"; } else b.textContent = "Resend in " + s + "s"; }, 500);
  }
  $("resend").addEventListener("click", async function () {
    try { await api("/auth/resend-registration-otp", { method: "POST", body: { email: sentTo } }); SS.toast("A new code is on its way", "ok"); otp.clear(); otp.focus(); startCooldown(45); }
    catch (e) { SS.toast(e.message, "error"); }
  });
  $("wrong").addEventListener("click", function () { go(2); });

  /* ---------- step 4 ---------- */
  function setSeats(n) { n = Math.max(5, Math.min(500, Math.round(n) || 60)); $("seats").value = n; document.querySelectorAll("#s-quick button").forEach(function (b) { b.classList.toggle("on", +b.dataset.n === n); }); renderSeats(); renderLive(); }
  $("s-minus").addEventListener("click", function () { setSeats((+$("seats").value || 60) - 5); });
  $("s-plus").addEventListener("click", function () { setSeats((+$("seats").value || 60) + 5); });
  $("seats").addEventListener("input", function () { var n = Math.max(0, Math.min(500, +$("seats").value || 0)); if (n) { renderSeats(); } });
  $("seats").addEventListener("change", function () { setSeats(+$("seats").value); });
  $("s-quick").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) setSeats(+b.dataset.n); });

  function renderShifts() {
    $("shift-rows").innerHTML = shifts.map(function (s, i) {
      return '<div class="shift" data-i="' + i + '"><input type="text" data-k="name" value="' + esc(s.name) + '" maxlength="60" aria-label="Shift name" />' +
        '<input type="time" data-k="start" value="' + s.start + '" aria-label="Starts" /><input type="time" data-k="end" value="' + s.end + '" aria-label="Ends" />' +
        '<input type="number" data-k="price" min="0" max="100000" value="' + s.price + '" aria-label="Price per month" />' +
        '<button type="button" class="tg' + (s.active ? " on" : "") + '" data-k="active" role="switch" aria-checked="' + s.active + '" aria-label="Shift on"></button>' +
        '<button type="button" class="xbtn" data-k="del" aria-label="Remove shift"' + (shifts.length < 2 ? " disabled" : "") + ">×</button></div>";
    }).join("");
  }
  $("shift-rows").addEventListener("input", function (e) {
    var row = e.target.closest(".shift"); if (!row) return; var s = shifts[+row.dataset.i], k = e.target.dataset.k;
    s[k] = k === "price" ? e.target.value : e.target.value; renderTimeline(); renderLive();
  });
  $("shift-rows").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return; var i = +b.closest(".shift").dataset.i;
    if (b.dataset.k === "active") { shifts[i].active = !shifts[i].active; renderShifts(); renderTimeline(); renderLive(); }
    if (b.dataset.k === "del" && shifts.length > 1) { shifts.splice(i, 1); renderShifts(); renderTimeline(); renderLive(); }
  });
  $("shift-add").addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    var t = b.dataset.add, n = t === "night" ? { name: "Night", start: "21:00", end: "06:00", price: 300, active: true } : t === "full" ? { name: "Full day", start: "06:00", end: "21:00", price: 600, active: true } : { name: "Shift " + (shifts.length + 1), start: "09:00", end: "13:00", price: 250, active: true };
    if (shifts.length >= 12) { SS.toast("You can add up to 12 shifts.", "error"); return; }
    shifts.push(n); renderShifts(); renderTimeline(); renderLive();
    if (t !== "custom") b.classList.add("hidden");
  });
  $("facs").innerHTML = FACILITIES.map(function (f) { return '<button type="button" data-f="' + esc(f) + '">' + esc(f) + "</button>"; }).join("");
  $("facs").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; facs[b.dataset.f] = !facs[b.dataset.f]; b.classList.toggle("on", facs[b.dataset.f]); renderLive(); });
  renderShifts(); setSeats(60);

  /* ---------- step 4: password ---------- */
  $("pw").addEventListener("input", function () { var ok = SS.pw($("pw").value); $("pw-hint").style.color = ok ? "var(--green)" : ""; SS.err($("g-pw"), ""); });
  function passwordOk() {
    var pw = $("pw").value;
    if (!SS.pw(pw)) { SS.err($("g-pw"), "Use 8+ characters with an uppercase letter, a lowercase letter and a number"); return false; }
    if (pw !== $("pw2").value) { SS.err($("g-pw2"), "Passwords do not match"); return false; }
    SS.err($("g-pw2"), "");
    if (!$("terms").checked) { SS.toast("Please accept the Terms and Privacy Policy", "error"); return false; }
    return true;
  }
  $("f5").addEventListener("submit", function (e) { e.preventDefault(); if (passwordOk()) go(5); });

  /* ---------- step 5: seats + shifts, then the account is created ---------- */
  $("f4").addEventListener("submit", function (e) {
    e.preventDefault();
    if ($("create").disabled) return;
    if (!passwordOk()) { go(4); return; }
    var n = +$("seats").value; SS.err($("e-seats").parentNode, n >= 5 && n <= 500 ? "" : "Enter between 5 and 500 seats");
    var msg = "";
    var names = {};
    shifts.forEach(function (s) {
      if (msg) return;
      if (String(s.name).trim().length < 2) msg = "Every shift needs a name.";
      else if (names[s.name.trim().toLowerCase()]) msg = "Two shifts are called “" + s.name + "”. Give each its own name.";
      else if (!s.start || !s.end || s.start === s.end) msg = "Shift “" + s.name + "”: set different start and end times.";
      else if (s.price === "" || isNaN(+s.price) || +s.price < 0 || +s.price > 100000) msg = "Shift “" + s.name + "”: enter a price from 0 to 1,00,000.";
      names[s.name.trim().toLowerCase()] = 1;
    });
    if (!msg && !shifts.some(function (s) { return s.active; })) msg = "Keep at least one shift switched on.";
    var el = $("e-shifts"); el.textContent = msg; el.style.display = msg ? "block" : "none";
    if (msg || n < 5 || n > 500) return;
    create();
  });

  async function create() {
    var pw = $("pw").value;
    var btn = $("create"); SS.loading(btn, true);
    var body = {
      signupVersion: 2, accountType: "center", email: sentTo, completionToken: token, password: pw, confirmPassword: $("pw2").value,
      libraryName: $("name").value.trim(), addressLine: $("addr").value.trim(), city: $("city").value.trim(), state: $("state").value, district: geo.district(), pincode: $("pin").value.trim(),
      seatCount: +$("seats").value, facilities: Object.keys(facs).filter(function (k) { return facs[k]; }), showPhonePublic: $("showphone").checked, phone: SS.mobile($("mobile").value),
      aadhaarNumber: SS.digits($("aad").value), aadhaarConsent: $("aad-ok").checked,
      shifts: shifts.map(function (s) { return { name: s.name.trim(), start: s.start, end: s.end, price: +s.price, active: !!s.active }; }),
    };
    if (gpsPos) { body.latitude = gpsPos.latitude; body.longitude = gpsPos.longitude; }
    try {
      var r = await api("/auth/complete-registration", { method: "POST", body: body });
      finish(r.data || {});
    } catch (err) {
      SS.toast(err.message, "error");
      if (/session expired|verify your email|start over/i.test(err.message)) { lock(false, false); setTimeout(function () { go(2); }, 1600); }
      else if (/aadhaar|mobile/i.test(err.message)) { lock(true, false); setTimeout(function () { go(2); }, 1600); }   // let them correct it
    } finally { SS.loading(btn, false); }
  }
  function row(k, v) { return v ? "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>" : ""; }
  function finish(d) {
    sendCard();
    ["f1", "f2", "f3", "f4", "f5"].forEach(function (id) { $(id).classList.add("hidden"); });
    $("head").classList.add("hidden"); $("done").classList.remove("hidden");
    var act = shifts.filter(function (s) { return s.active; });
    $("sum").innerHTML = row("Library", d.centerName || $("name").value.trim()) + row("Owner", $("owner").value.trim()) + row("Login email", sentTo) +
      row("Seats", $("seats").value) + row("Shifts", act.length + " active") + row("Address", d.addressFull || [$("addr").value, $("city").value].join(", "));
    $("lv-chips").innerHTML = '<span class="chip ok">Accepting requests</span>';
  }
  go(1);
})();
