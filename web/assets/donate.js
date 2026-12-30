/* Donate / Premium / "support us" popups are permanently removed. This file is intentionally a no-op:
   it also blocks any old cached copy of the popup script from starting. */
window.__dsDonate = true;
window.openDonate = function () {};
(function(){ try {
  var kill = function(){ document.querySelectorAll('[data-donate],.ds-nudge,.ds-sub-ov,.ds-premium-bar,#ds-premium-bar,#ds-nudge').forEach(function(e){ e.remove(); }); document.documentElement.classList.remove('ds-lock'); };
  kill(); document.addEventListener('DOMContentLoaded', kill); setInterval(kill, 3000);
} catch (e) {} })();
