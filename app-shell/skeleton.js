/* Study Space — skeleton screens.
 * While a page loads, the shell shows a grey "ghost" of THAT page's real layout (not one generic block),
 * so the screen feels instant and the content simply fades into place.
 *   AppSkel.html("/admin/students.html")  ->  html string for the .ld overlay
 */
(function () {
  "use strict";
  var h = function (c, st) { return '<i class="sk ' + (c || "") + '"' + (st ? ' style="' + st + '"' : "") + "></i>"; };
  var rep = function (n, f) { var o = "", i; for (i = 0; i < n; i++) o += f(i); return o; };
  var wrap = function (cls, inner) { return '<div class="skw ' + cls + '">' + inner + "</div>"; };

  var parts = {
    hero: function () { return '<div class="sk-hero">' + h("sk-l", "width:46%;height:14px") + h("sk-l", "width:72%;height:24px;margin-top:10px") + h("sk-l", "width:58%;height:12px;margin-top:12px") + "</div>"; },
    tiles: function (n) { return '<div class="sk-tiles">' + rep(n || 4, function () { return '<div class="sk-tile">' + h("sk-c", "width:30px;height:30px") + h("sk-l", "width:50%;height:20px;margin-top:12px") + h("sk-l", "width:72%;height:10px;margin-top:8px") + "</div>"; }) + "</div>"; },
    search: function () { return '<div class="sk-search">' + h("sk-c", "width:20px;height:20px") + h("sk-l", "flex:1;height:12px") + "</div>"; },
    chips: function (n) { return '<div class="sk-chips">' + rep(n || 4, function (i) { return h("sk-p", "width:" + (58 + (i * 17) % 38) + "px;height:32px"); }) + "</div>"; },
    rows: function (n, avatar) { return '<div class="sk-list">' + rep(n || 6, function (i) { return '<div class="sk-row">' + (avatar === false ? h("sk-r", "width:40px;height:40px") : h("sk-c", "width:46px;height:46px")) + '<div class="sk-col">' + h("sk-l", "width:" + (46 + (i * 13) % 34) + "%;height:13px") + h("sk-l", "width:" + (62 + (i * 7) % 26) + "%;height:10px;margin-top:9px") + "</div>" + h("sk-p", "width:54px;height:24px") + "</div>"; }) + "</div>"; },
    card: function (hgt) { return '<div class="sk-card" style="height:' + (hgt || 120) + 'px">' + h("sk-l", "width:38%;height:13px") + h("sk-l", "width:90%;height:10px;margin-top:14px") + h("sk-l", "width:76%;height:10px;margin-top:9px") + h("sk-l", "width:60%;height:10px;margin-top:9px") + "</div>"; },
    seats: function () { return '<div class="sk-seats">' + rep(30, function (i) { return h("sk-r", "aspect-ratio:1;border-radius:12px;animation-delay:" + ((i % 6) * 70) + "ms"); }) + "</div>"; },
    form: function (n) { return rep(n || 5, function (i) { return '<div class="sk-field">' + h("sk-l", "width:" + (28 + (i * 11) % 24) + "%;height:10px") + h("sk-r", "width:100%;height:46px;margin-top:8px") + "</div>"; }); },
    profile: function () { return '<div class="sk-prof">' + h("sk-c", "width:92px;height:92px") + h("sk-l", "width:52%;height:18px;margin-top:14px") + h("sk-l", "width:34%;height:11px;margin-top:9px") + "</div>"; },
    cal: function () { return '<div class="sk-cal">' + rep(35, function (i) { return h("sk-r", "aspect-ratio:1;border-radius:10px;animation-delay:" + ((i % 7) * 60) + "ms"); }) + "</div>"; },
    bar: function () { return h("sk-l", "width:34%;height:16px;margin:6px 2px 12px"); }
  };

  var P = parts;
  var T = {
    "admin-home":  function () { return wrap("", P.hero() + P.tiles(4) + P.bar() + P.rows(3) + P.card(130)); },
    "list":        function () { return wrap("", P.search() + P.chips(4) + P.rows(7)); },
    "seats":       function () { return wrap("", P.chips(3) + P.tiles(3) + P.seats()); },
    "form":        function () { return wrap("", P.card(86) + P.form(6)); },
    "detail":      function () { return wrap("", P.profile() + P.tiles(2) + P.card(150) + P.card(120)); },
    "notif":       function () { return wrap("", P.chips(3) + P.rows(7, false)); },
    "student-home":function () { return wrap("", P.hero() + P.tiles(2) + P.card(140) + P.rows(3, false)); },
    "calendar":    function () { return wrap("", P.chips(3) + P.cal() + P.rows(2, false)); },
    "profile":     function () { return wrap("", P.profile() + P.form(4)); },
    "public":      function () { return wrap("", P.hero() + P.card(180) + P.card(150) + P.card(150)); },
    "settings":    function () { return wrap("", P.rows(8, false)); },
    "default":     function () { return wrap("", P.hero() + P.card(130) + P.card(130) + P.rows(3)); }
  };

  var MAP = [
    [/\/admin\/dashboard\.html/, "admin-home"], [/\/admin\/(students|requests|join-requests|deleted-accounts|change-requests)\.html|\/student\/(find|requests)\.html/, "list"],
    [/\/admin\/seats\.html|\/admin\/shifts\.html/, "seats"], [/\/admin\/(add-student|manage-home|contact|security)\.html|create-center|register|forgot-password/, "form"],
    [/\/admin\/student-detail\.html|\/center\.html/, "detail"], [/notifications\.html|inbox\.html/, "notif"],
    [/\/student\/dashboard\.html/, "student-home"], [/calendar\.html/, "calendar"], [/\/student\/(profile|contact|account)\.html|\/me\.html/, "profile"],
    [/public\.html|find-centers\.html/, "public"], [/settings\.html/, "settings"]
  ];
  function kind(path) {
    path = String(path || "").split("#")[0].split("?")[0];
    for (var i = 0; i < MAP.length; i++) if (MAP[i][0].test(path)) return MAP[i][1];
    return "default";
  }
  window.AppSkel = { html: function (path) { return (T[kind(path)] || T["default"])(); }, kind: kind };
})();
