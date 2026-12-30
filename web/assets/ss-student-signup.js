/* Student sign-up: details -> email code -> password -> pick a library. */
(function () {
  "use strict";
  var $ = SS.$, step = 1, token = "", sentTo = "", otp = null, timer = null, verified = false;
  var COPY = [["Your study profile starts here.", "Libraries use these details to contact you about your request."], ["Check your email.", "The code proves this email is yours."], ["Almost done.", "Set a password, then choose a library."]];
  $("brand").innerHTML = SS.brand();
  SS.wireEyes(); primeCsrf(); SS.redirectIfSignedIn(); (function(){var q=new URLSearchParams(location.search).get("email");if(q)$("email").value=q;})();

  function live() {
    var n = $("name").value.trim(), m = SS.fmtMobile($("mobile").value), c = $("city").value.trim();
    $("lv-av").textContent = SS.initial(n); $("lv-name").textContent = n || "Your name";
    $("lv-sub").textContent = (m ? "+91 " + m : "+91") + (c ? " · " + c : "");
    var l = $("live"); l.classList.add("pulse"); setTimeout(function () { l.classList.remove("pulse"); }, 240);
  }
  ["name", "mobile", "city"].forEach(function (id) { $(id).addEventListener("input", live); });
  $("mobile").addEventListener("input", function () { $("mobile").value = SS.fmtMobile($("mobile").value); });

  /* state <-> city <-> PIN code */
  var PINS = window.IndiaPinData.P, autoCity = "", autoPin = "";
  window.IndiaGeo.states.forEach(function (st) { $("state").add(new Option(st, st)); });
  function inRange(list, pin) {
    return list.split(",").some(function (r) { var p = r.split("-"); return pin >= +p[0] && pin <= +(p[1] || p[0]); });
  }
  function findPin(pin) {
    for (var st in PINS) for (var d in PINS[st]) if (inRange(PINS[st][d], +pin)) return { state: st, district: d };
    return null;
  }
  function cityList() {
    $("cities").innerHTML = "";
    window.IndiaGeo.districts($("state").value).forEach(function (d) { $("cities").appendChild(new Option(d, d)); });
  }
  /* start the PIN box with the digits every PIN of this state / district shares; typed digits are never replaced */
  function pinStart() {
    var st = PINS[$("state").value], pin = $("pincode");
    if (!st || (pin.value && pin.value !== autoPin)) return;
    var city = $("city").value.trim().toLowerCase(), key = Object.keys(st).filter(function (d) { return d.toLowerCase() === city; })[0];
    var nums = (key ? st[key] : Object.keys(st).map(function (d) { return st[d]; }).join(",")).split(/[,-]/);
    var pre = nums.reduce(function (p, n) { while (n.indexOf(p) !== 0) p = p.slice(0, -1); return p; }, nums[0]).slice(0, 4);
    pin.value = autoPin = pre;
  }
  $("state").addEventListener("change", function () {
    if ($("city").value === autoCity) $("city").value = autoCity = "";
    SS.err($("g-state"), ""); cityList(); pinStart();
  });
  $("city").addEventListener("change", pinStart);
  $("pincode").addEventListener("input", function () {
    var v = SS.digits($("pincode").value).slice(0, 6); $("pincode").value = v; autoPin = ""; SS.err($("g-pin"), "");
    var hit = v.length === 6 && findPin(v);
    if (!hit) return;
    if ($("state").value !== hit.state) { $("state").value = hit.state; SS.err($("g-state"), ""); cityList(); if ($("city").value === autoCity) $("city").value = ""; }
    if (!$("city").value.trim() || $("city").value === autoCity) { $("city").value = autoCity = hit.district; SS.err($("g-city"), ""); live(); }
  });
  SS.dupCheck("email", "g-email", "email", SS.validEmail);

  function go(n) {
    step = n;
    ["f1", "f2", "f3"].forEach(function (id, i) { $(id).classList.toggle("hidden", i + 1 !== n); });
    $("kick").textContent = "Step " + n + " of 3"; $("bar").style.width = (n / 3 * 100) + "%";
    $("side-h").textContent = COPY[n - 1][0]; $("side-p").textContent = COPY[n - 1][1];
    if (n === 2 && otp) setTimeout(function () { otp.focus(); }, 80);
    else { var f = $("f" + n).querySelector("input"); if (f) setTimeout(function () { f.focus({ preventScroll: true }); }, 60); }
  }

  $("f1").addEventListener("submit", async function (e) {
    e.preventDefault();
    var bad = false;
    function chk(g, ok, m) { SS.err($(g), ok ? "" : m); if (!ok) bad = true; }
    chk("g-name", $("name").value.trim().length >= 2, "Enter your full name");
    chk("g-mobile", SS.validMobile($("mobile").value), "Enter a valid 10-digit mobile number");
    chk("g-city", $("city").value.trim().length >= 2, "Enter your city");
    chk("g-email", SS.validEmail($("email").value.trim()), "Enter a valid email address");
    chk("g-state", !!$("state").value, "Select your state");
    chk("g-pin", /^[1-9]\d{5}$/.test($("pincode").value), "Enter 6 digits");
    if ($("g-email").dataset.taken) chk("g-email", false, $("g-email").dataset.taken);
    if (bad) return;
    var btn = $("send"); SS.loading(btn, true);
    try {
      await api("/auth/register", { method: "POST", body: { signupVersion: 2, accountType: "student", fullName: $("name").value.trim(), email: $("email").value.trim() } });
      sentTo = $("email").value.trim().toLowerCase(); $("otp-to").textContent = sentTo;
      if (!otp) otp = SSOtp.mount($("otp"), { onComplete: verifyCode, onVerified: function () { $("lv-ver").classList.remove("hidden"); go(3); } }); else otp.clear();
      cooldown(45); go(2);
    } catch (err) {
      if (/mobile/i.test(err.message)) SS.err($("g-mobile"), err.message); else if (/registered|sign in/i.test(err.message)) SS.err($("g-email"), err.message);
      SS.toast(err.message, "error");
    } finally { SS.loading(btn, false); }
  });
  async function verifyCode(code) {
    try { var r = await api("/auth/verify-registration-otp", { method: "POST", body: { email: sentTo, otp: code } }); token = (r.data && r.data.completionToken) || ""; return { ok: !!token, message: token ? "" : "Could not verify. Try again." }; }
    catch (e) { return { ok: false, message: e.message }; }
  }
  function cooldown(sec) {
    var end = Date.now() + sec * 1000, b = $("resend"); b.disabled = true; clearInterval(timer);
    timer = setInterval(function () { var s = Math.ceil((end - Date.now()) / 1000); if (s <= 0) { clearInterval(timer); b.disabled = false; b.textContent = "Resend code"; } else b.textContent = "Resend in " + s + "s"; }, 500);
  }
  $("resend").addEventListener("click", async function () {
    try { await api("/auth/resend-registration-otp", { method: "POST", body: { email: sentTo } }); SS.toast("A new code is on its way", "ok"); otp.clear(); otp.focus(); cooldown(45); } catch (e) { SS.toast(e.message, "error"); }
  });
  $("wrong").addEventListener("click", function () { go(1); });

  $("f3").addEventListener("submit", async function (e) {
    e.preventDefault();
    var pw = $("pw").value;
    if (!SS.pw(pw)) { SS.err($("g-pw"), "Use 8+ characters with an uppercase letter, a lowercase letter and a number"); return; }
    SS.err($("g-pw"), "");
    if (pw !== $("pw2").value) { SS.err($("g-pw2"), "Passwords do not match"); return; }
    if (!$("terms").checked) { SS.toast("Please accept the Terms and Privacy Policy", "error"); return; }
    var btn = $("create"); SS.loading(btn, true);
    try {
      await api("/auth/complete-registration", { method: "POST", body: { signupVersion: 2, accountType: "student", email: sentTo, completionToken: token, password: pw, confirmPassword: $("pw2").value, city: $("city").value.trim(), state: $("state").value, pincode: $("pincode").value, phone: SS.mobile($("mobile").value) } });
      ["f1", "f2", "f3", "head"].forEach(function (id) { $(id).classList.add("hidden"); });
      $("done").classList.remove("hidden"); $("hi").textContent = $("name").value.trim().split(" ")[0];
    } catch (err) { SS.toast(err.message, "error"); if (/expired|start over/i.test(err.message)) setTimeout(function () { go(1); }, 1500); }
    finally { SS.loading(btn, false); }
  });
  go(1);
})();
