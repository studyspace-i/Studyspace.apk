/* Close study center (owner) / delete account (staff) — shown inside Settings → Support / Help.
 * AccountClosure.mount(container, { role: "admin" | "staff" | "student", centerName })
 * The owner's action only SENDS a closure request (a support ticket). Nothing is erased from this page:
 * the developer confirms with the owner first. Needs main.js (api, toast) and delete-ui.js (DeleteUI). */
(function () {
  "use strict";
  var SUBJECT = "Close my study center";
  var CONTACT = "/admin/contact.html?tab=help";
  var BTN_RED = "rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed";
  var BTN_GREY = "rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50";
  var INPUT = "w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-red-400 focus:ring-2 focus:ring-red-100";

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }
  function add(parent) { for (var i = 1; i < arguments.length; i++) parent.appendChild(arguments[i]); return parent; }
  function button(cls, text, onClick) { var b = el("button", cls, text); b.type = "button"; b.addEventListener("click", onClick); return b; }
  function link(cls, text, href) { var a = el("a", cls, text); a.href = href; return a; }

  function header(title, sub, badge) {
    var h = el("div", "flex flex-wrap items-start gap-3 border-b border-slate-100 p-5");
    var t = el("div", "min-w-0 flex-1 basis-48");
    add(t, el("h3", "text-base font-extrabold text-slate-900", title), el("p", "mt-0.5 text-sm leading-relaxed text-slate-500", sub));
    return add(h, el("span", "grid h-11 w-11 flex-none place-items-center rounded-xl bg-red-50 text-xl", "🗑️"), t,
      el("span", "rounded-full bg-red-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wide text-red-700 ring-1 ring-red-100", badge));
  }
  function steps(items) {
    var wrap = el("div"); wrap.appendChild(el("h4", "text-sm font-extrabold text-slate-900", "How it works"));
    var ol = el("ol", "mt-3 grid gap-3 sm:grid-cols-2");
    items.forEach(function (s, i) {
      var li = el("li", "flex gap-3 rounded-xl bg-slate-50 p-3 ring-1 ring-slate-100"), t = el("div", "min-w-0");
      add(t, el("b", "block text-sm text-slate-900", s[0]), el("span", "block text-xs leading-relaxed text-slate-500", s[1]));
      ol.appendChild(add(li, el("span", "grid h-7 w-7 flex-none place-items-center rounded-full bg-indigo-600 text-xs font-extrabold text-white", String(i + 1)), t));
    });
    return add(wrap, ol);
  }
  function listBox(title, mark, tone, items) {
    var box = el("div", "rounded-xl p-4 ring-1 " + tone), ul = el("ul", "mt-2 space-y-1.5 text-[13px] leading-relaxed text-slate-700");
    box.appendChild(el("h4", "text-sm font-extrabold text-slate-900", title));
    items.forEach(function (x) { ul.appendChild(add(el("li", "flex gap-2"), el("span", "flex-none", mark), el("span", "", x))); });
    return add(box, ul);
  }
  function question(q, a) {
    var d = el("details", "group rounded-xl border border-slate-200 bg-white");
    var s = el("summary", "flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-900");
    add(s, el("span", "", q), el("span", "text-slate-400 transition group-open:rotate-45", "＋"));
    return add(d, s, el("p", "px-4 pb-4 text-[13px] leading-relaxed text-slate-600", a));
  }

  // ---------------------------------------------------------------- request dialog (center owner)
  function openDialog(centerName, onSent) {
    var expected = (centerName || "").trim() || "CLOSE";
    var back = el("div", "fixed inset-0 z-[9999] flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm");
    var card = el("div", "w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl");
    card.setAttribute("role", "dialog"); card.setAttribute("aria-modal", "true"); card.setAttribute("aria-label", "Request center closure");
    var sending = false;
    function close() { if (sending) return; back.remove(); document.removeEventListener("keydown", onKey); }
    function onKey(e) { if (e.key === "Escape") close(); }
    function field(label, node) { var w = el("label", "block"); add(w, el("span", "mb-1 block text-xs font-bold text-slate-600", label), node); card.appendChild(w); w.classList.add("mt-3"); return node; }
    function check(text) {
      var w = el("label", "mt-3 flex cursor-pointer items-start gap-2.5 text-[13px] leading-relaxed text-slate-700"), c = el("input", "mt-1 h-4 w-4 flex-none"); c.type = "checkbox";
      add(w, c, el("span", "", text)); card.appendChild(w); return c;
    }

    add(card, el("h2", "text-lg font-extrabold text-slate-900", "Request center closure"),
      el("p", "mt-1 text-sm text-slate-500", "This sends a request to the developer. Nothing is deleted until the details are confirmed with you."));

    var reason = field("Reason", el("select", INPUT));
    ["Select a reason…", "Closing the business", "Moving to another system", "Created by mistake / test center", "Problem with the service", "Other"].forEach(function (r, i) { var o = el("option", "", r); o.value = i ? r : ""; reason.appendChild(o); });
    var date = field("Preferred closing date (optional)", el("input", INPUT)); date.type = "date";
    var now = new Date(); date.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
    var note = field("Anything else we should know? (optional)", el("textarea", INPUT)); note.rows = 3; note.maxLength = 1500;
    var copy = check("Please send me a copy of my center's data before closing."); copy.checked = true;
    var ack1 = check("I understand that closing removes all students, staff, payments and records, and my own login.");
    var ack2 = check("I will inform my students and staff before the closing date.");
    var confirmIn = field("Type  " + expected + "  to confirm", el("input", INPUT)); confirmIn.autocomplete = "off"; confirmIn.spellcheck = false;
    var error = el("p", "mt-3 hidden rounded-xl bg-red-50 p-3 text-sm text-red-700"); error.setAttribute("role", "alert"); card.appendChild(error);

    var send = button(BTN_RED, "Send closure request", async function () {
      sending = true; send.disabled = true; send.textContent = "Sending…"; error.classList.add("hidden");
      var body = ["I would like to close my study center.", "",
        "Center: " + (centerName || "-"), "Reason: " + reason.value, "Preferred date: " + (date.value || "No preference"),
        "Send me a copy of my data first: " + (copy.checked ? "Yes" : "No"), "Notes: " + (note.value.trim() || "-"), "",
        "I understand that all students, staff, payments, records and my own login will be removed."].join("\n");
      try {
        var res = await api("/support/threads", { method: "POST", body: { kind: "request", category: "account", priority: "high", subject: SUBJECT, body: body, notifyEmail: true } });
        sending = false; close(); toast(res.message || "Closure request sent"); onSent();
      } catch (e) {
        sending = false; send.textContent = "Send closure request"; validate();
        error.textContent = e.message || "Could not send the request. Please try again."; error.classList.remove("hidden");
      }
    });
    function validate() { send.disabled = sending || !(reason.value && ack1.checked && ack2.checked && confirmIn.value.trim().toLowerCase() === expected.toLowerCase()); }
    card.addEventListener("input", validate); card.addEventListener("change", validate); validate();

    card.appendChild(add(el("div", "mt-5 flex flex-wrap justify-end gap-2"), button(BTN_GREY, "Keep my center", close), send));
    back.appendChild(card); document.body.appendChild(back);
    back.addEventListener("mousedown", function (e) { if (e.target === back) close(); });
    document.addEventListener("keydown", onKey);
    reason.focus();
  }

  // ---------------------------------------------------------------- owner: action bar (request / track / withdraw)
  async function drawStatus(bar, centerName) {
    bar.textContent = ""; bar.appendChild(el("p", "text-sm text-slate-400", "Checking request status…"));
    var open = null;
    try {
      var res = await api("/support/threads");
      open = (res.data || []).find(function (t) { return t.subject === SUBJECT && (t.status !== "closed" && t.status !== "resolved"); }) || null;
    } catch (e) { /* status unknown: still offer the request button */ }
    bar.textContent = "";
    var text = el("div", "min-w-0 flex-1"), actions = el("div", "flex flex-wrap gap-2");
    if (open) {
      add(text, el("b", "block text-sm text-amber-800", "⏳ Closure request sent — " + open.ticketNo),
        el("span", "block text-xs leading-relaxed text-slate-600", "Your center is still active. Follow the replies in Support tickets."));
      var withdraw = button(BTN_GREY, "Withdraw request", async function () {
        if (!confirm("Withdraw your closure request? Your center will stay open.")) return;
        withdraw.disabled = true;
        try {
          await api("/support/threads/" + open.id + "/messages", { method: "POST", body: { body: "Please cancel this closure request. I want to keep my study center." } });
          await api("/support/threads/" + open.id + "/close", { method: "POST" });
          toast("Closure request withdrawn"); drawStatus(bar, centerName);
        } catch (e) { toast(e.message, "error"); withdraw.disabled = false; }
      });
      add(actions, link(BTN_GREY, "🎫 View ticket", CONTACT), withdraw);
    } else {
      add(text, el("b", "block text-sm text-slate-900", "Ready to close your center?"),
        el("span", "block text-xs leading-relaxed text-slate-500", "You will review and confirm before anything is sent."));
      add(actions, link(BTN_GREY, "💬 Talk to us first", "/admin/contact.html"),
        button(BTN_RED, "Request center closure", function () { openDialog(centerName, function () { drawStatus(bar, centerName); }); }));
    }
    add(bar, text, actions);
  }

  window.AccountClosure = {
    mount: function (root, opts) {
      var owner = opts.role === "admin";
      var card = el("section", "overflow-hidden rounded-2xl border border-red-200 bg-white shadow-sm"), body = el("div", "space-y-5 p-5");
      var bar = el("div", "flex flex-wrap items-center justify-between gap-3 border-t border-red-100 bg-red-50/50 p-5");
      if (owner) {
        card.appendChild(header("Close my study center", "Closing is permanent, so the developer does it together with you. Send a request and everything is confirmed with you first.", "Permanent"));
        add(body,
          steps([["Send a request", "Fill in the short form. You get a ticket ID to follow, plus an email receipt."],
            ["We confirm with you", "The developer replies in your ticket to check the details and the closing date."],
            ["A backup is saved", "A copy of the center is placed in the recycle bin before anything is erased."],
            ["Your center is closed", "The center, its data and all its logins are permanently deleted."]]),
          add(el("div", "grid gap-3 md:grid-cols-2"),
            listBox("What will be removed", "✕", "bg-red-50/60 ring-red-100", ["All students and their memberships", "Payments, attendance and study history", "Staff accounts and your own login", "Public center page, Wi-Fi details and notifications", "Your support tickets"]),
            listBox("Before you send the request", "✓", "bg-emerald-50/60 ring-emerald-100", ["Collect any pending fees", "Tell your students and staff the closing date", "Save the invoices and records you need", "Ask for a copy of your data (option in the form)"])),
          add(el("div", "grid gap-2"),
            question("Can I change my mind?", "Yes, until the center is closed. Use “Withdraw request” here, or reply in your ticket."),
            question("Can a closed center be restored?", "Not automatically. The backup is a download-only record, so please treat closing as permanent."),
            question("I only want to remove some students or staff.", "You don't need to close the center. Remove students from the Students page and staff from Settings → Staff.")));
        add(card, body, bar); root.appendChild(card); drawStatus(bar, opts.centerName);
      } else {
        var student = opts.role === "student";
        card.appendChild(header("Delete my account", student ? "Removes your own student account. It is kept for 30 days in case you change your mind." : "Removes your own staff login only. The study center and its students are not affected.", "30-day restore"));
        add(body,
          steps([["Confirm it's you", "Enter your password and type DELETE."],
            ["You are signed out", "You are signed out on every device immediately."],
            ["30 days to restore", "Sign in again and confirm with an 8-digit email code."],
            ["Permanent removal", "After 30 days the account is removed and you would need a new one."]]));
        if (student) add(body,
          add(el("div", "grid gap-3 md:grid-cols-2"),
            listBox("What is affected", "✕", "bg-red-50/60 ring-red-100", ["Your profile and sign-in", "Your membership and payment history", "Your study history"]),
            listBox("Before you delete", "✓", "bg-emerald-50/60 ring-emerald-100", ["Clear any pending fees with your center", "Save the receipts you need", "Make sure you can open your account email"])),
          add(el("div", "grid gap-2"),
            question("Can I get my account back?", "Yes, within 30 days. Sign in again and confirm with the 8-digit code we email you."),
            question("I only want to leave my study center.", "You don't need to delete your account. Open My Center → Leave this center.")));
        add(bar, el("span", "min-w-0 flex-1 text-xs text-slate-500", "Need help instead? Contact the developer before deleting."),
          button(BTN_RED, "Delete my account", function () { window.DeleteUI.selfDelete(); }));
        add(card, body, bar); root.appendChild(card);
      }
    },
  };
})();
