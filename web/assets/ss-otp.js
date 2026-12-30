/* Study Space — "twofold" 6-digit code input (vanilla port of the otp-twofold idea).
 *   - one real <input autocomplete="one-time-code"> sits over the drawn field, so typing, paste, phone autofill
 *     and screen readers work as usual
 *   - each half sets when its 3 digits are in; the 6th digit sends the code
 *   - checking: the halves close into one bar that winds up
 *   - right code: the bar folds into one green tick       - wrong code: the seam opens, a red "!" stands up
 *   SSOtp.mount(el, { onComplete: async (code) => ({ ok: true } | { ok: false, message }) })
 */
(function () {
  "use strict";
  var TICK = '<svg class="tick" viewBox="0 0 76 76" aria-hidden="true"><path d="M23 39l11 11 21-23"/></svg>';
  function half(cls) { var h = '<div class="half ' + cls + '">'; for (var i = 0; i < 3; i++) h += '<span class="d"></span>'; return h + "</div>"; }

  function mount(root, opts) {
    opts = opts || {};
    root.innerHTML = '<div class="otp2" role="group" aria-label="6-digit verification code">' +
      '<div class="otp2-bar">' + half("l") + '<div class="dash" aria-hidden="true">·</div>' + half("r") + "</div>" + TICK +
      '<input type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="64" aria-label="Verification code" />' +
      '<div class="otp2-state" aria-live="polite"></div></div>';
    var box = root.querySelector(".otp2"), input = box.querySelector("input"), state = box.querySelector(".otp2-state");
    var cells = box.querySelectorAll(".d"), halves = box.querySelectorAll(".half");
    var value = "", busy = false, done = false;

    function paint() {
      for (var i = 0; i < 6; i++) { cells[i].textContent = value[i] || ""; cells[i].classList.toggle("f", !!value[i]); cells[i].classList.toggle("cur", i === value.length); }
      halves[0].classList.toggle("set", value.length >= 3); halves[1].classList.toggle("set", value.length >= 6);
    }
    function say(html) { state.innerHTML = html || ""; }

    async function check() {
      busy = true; box.classList.remove("bad"); box.classList.add("checking"); say("Checking…"); input.disabled = true;
      var res, t0 = Date.now(), code = value;
      try { res = await opts.onComplete(code); } catch (e) { res = { ok: false, message: (e && e.message) || "Could not check the code. Try again." }; }
      var wait = Math.max(0, 650 - (Date.now() - t0));   // let the "winding" be seen even on a fast network
      setTimeout(function () {
        box.classList.remove("checking"); input.disabled = false;
        if (res && res.ok) { done = true; box.classList.add("ok"); say("Email verified"); input.blur(); input.disabled = true; if (opts.onVerified) setTimeout(opts.onVerified, 1500); }
        else { box.classList.add("bad"); say((res && res.message ? window.SS.esc(res.message) : "That code is not right") + ' <span class="struck">' + window.SS.esc(code) + "</span>"); value = ""; paint(); setTimeout(function () { input.focus(); }, 30); }
        busy = false;
      }, wait);
    }

    input.addEventListener("input", function () {
      if (busy || done) { input.value = ""; return; }
      var raw = input.value; input.value = "";
      var m = raw.match(/\d{6}/); var d = m ? m[0] : raw.replace(/\D+/g, "");   // a pasted SMS: pick the 6-digit code out of the text
      value = (value + d).slice(0, 6);
      if (box.classList.contains("bad")) { box.classList.remove("bad"); say(""); }
      paint();
      if (value.length === 6) check();
    });
    input.addEventListener("keydown", function (e) {
      if (busy || done) return;
      if (e.key === "Backspace") { e.preventDefault(); value = value.slice(0, -1); box.classList.remove("bad"); say(""); paint(); }
      if (e.key === "Enter" && value.length === 6) check();
    });
    input.addEventListener("focus", function () { box.classList.add("focus"); });
    input.addEventListener("blur", function () { box.classList.remove("focus"); });
    box.addEventListener("click", function () { if (!done) input.focus(); });
    paint();

    return {
      focus: function () { input.focus(); },
      clear: function () { value = ""; done = false; busy = false; input.disabled = false; box.classList.remove("bad", "ok", "checking"); say(""); paint(); },
      value: function () { return value; },
    };
  }
  window.SSOtp = { mount: mount };
})();
