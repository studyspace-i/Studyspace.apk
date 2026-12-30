/* Renew + "Student left" dialogs, shared by the Dashboard, Students list and Student detail pages.
 * Needs main.js (api, toast). Uses the existing billing API:
 *   GET  /admin/billing/{membershipId}
 *   POST /admin/billing/{membershipId}  { action: "pay" | "leave", ... }
 *   DELETE /admin/students/{studentId}   (only when "remove from center" is ticked)
 */
(() => {
  "use strict";
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
  const rs = (n) => "₹" + Math.round(Number(n) || 0).toLocaleString("en-IN");
  const day = (d) => { const x = new Date(String(d).replace(" ", "T")); return isNaN(x) ? "–" : x.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }); };
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
  const inputCls = "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-blue-100";

  function modal({ icon, title, tone, build, actions }) {
    const tones = { red: "bg-red-100 text-red-600", amber: "bg-amber-100 text-amber-600", green: "bg-emerald-100 text-emerald-600", blue: "bg-blue-100 text-blue-600" };
    const back = el("div", "fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm");
    const card = el("div", "max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl");
    const head = el("div", "mb-3 flex items-center gap-3");
    head.appendChild(el("div", "grid h-11 w-11 flex-none place-items-center rounded-full text-xl " + (tones[tone] || tones.blue), icon));
    head.appendChild(el("h2", "text-lg font-bold text-gray-900", title));
    card.appendChild(head);
    const body = el("div", "space-y-3 text-sm text-gray-600");
    card.appendChild(body);
    const row = el("div", "mt-5 flex flex-wrap justify-end gap-2");
    card.appendChild(row);
    const ctl = { close: () => back.remove(), body };
    build(body, ctl);
    actions.forEach((a) => {
      const b = el("button", a.cls || "rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50", a.label);
      b.type = "button";
      b.addEventListener("click", async () => {
        if (!a.onClick) return ctl.close();
        b.disabled = true; b.classList.add("opacity-60");
        try { const r = await a.onClick(ctl); if (r !== false) ctl.close(); }
        catch (e) { toast(e.message, "error"); b.disabled = false; b.classList.remove("opacity-60"); }
      });
      row.appendChild(b);
    });
    back.addEventListener("mousedown", (e) => { if (e.target === back) ctl.close(); });
    back.appendChild(card); document.body.appendChild(back);
    return ctl;
  }

  const field = (parent, label, node) => {
    const w = el("div"); w.appendChild(el("label", "mb-1 block text-xs font-semibold text-gray-700", label)); w.appendChild(node); parent.appendChild(w); return node;
  };
  const input = (type, value) => { const i = el("input", inputCls); i.type = type; if (value !== undefined) i.value = value; if (type === "number") i.min = "0"; return i; };
  const methodSelect = () => { const s = el("select", inputCls); s.innerHTML = '<option value="cash">Cash</option><option value="online">Online / UPI</option>'; return s; };
  const who = (name, sub) => { const d = el("div", "rounded-lg bg-gray-50 px-3 py-2"); d.appendChild(el("div", "font-semibold text-gray-800", name)); if (sub) d.appendChild(el("div", "text-xs text-gray-500", sub)); return d; };

  /** After a payment / settlement: shows what was sent and offers WhatsApp (student or parent) + copy. */
  function showBill(bill, opts) {
    if (!bill) return;
    opts = opts || {};
    const waUrl = (phone) => {
      const d = String(phone || "").replace(/\D/g, "");
      const n = d.length === 10 ? "91" + d : d.length === 11 && d.startsWith("0") ? "91" + d.slice(1) : d;
      return n.length >= 11 ? "https://wa.me/" + n + "?text=" + encodeURIComponent(bill.whatsappText) : "";
    };
    modal({
      icon: "🧾", title: bill.title || "Bill", tone: "green",
      build: (b) => {
        const st = el("div", "rounded-lg px-3 py-2 text-xs font-semibold " + (bill.emailSent ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"));
        st.textContent = bill.emailSent ? "📧 Full bill emailed to " + bill.email : (bill.email ? "⚠️ Email could not be sent to " + bill.email + " — send it on WhatsApp below." : "⚠️ This student has no email — send the bill on WhatsApp below.");
        b.appendChild(st);
        const pre = el("pre", "max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-gray-200 bg-gray-50 p-3 text-xs leading-5 text-gray-800");
        pre.textContent = bill.whatsappText; b.appendChild(pre);
      },
      actions: [
        { label: "Close" },
        { label: "Copy", onClick: async () => { try { await navigator.clipboard.writeText(bill.whatsappText); toast("Bill copied"); } catch (e) { toast("Could not copy", "error"); } return false; } },
        ...(opts.parentPhone && waUrl(opts.parentPhone) ? [{ label: "📲 Parent", cls: "rounded-lg border border-emerald-600 px-4 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50", onClick: () => { window.open(waUrl(opts.parentPhone), "_blank"); return false; } }] : []),
        { label: "📲 Send on WhatsApp", cls: "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700", onClick: () => {
          const u = waUrl(bill.phone || opts.phone); if (!u) throw new Error("No valid WhatsApp number for this student");
          window.open(u, "_blank"); return false; } },
      ],
    });
  }

  /** Record a payment / renew. opts: { name, studentId, membershipId, onDone } */
  async function renew(opts) {
    if (!opts.membershipId) { toast("This student has no membership to renew.", "error"); return; }
    let info;
    try { info = (await api("/admin/billing/" + opts.membershipId)).data; }
    catch (e) { toast(e.message, "error"); return; }
    if (info.closed) { toast("This membership is closed (student left). Admit the student again to start a new one.", "error"); return; }
    let amt, disc, method;
    modal({
      icon: "🔄", title: "Renew — " + opts.name, tone: "green",
      build: (b) => {
        b.appendChild(who(opts.name, "Paid until " + day(info.paidUntil) + (info.overdueDays ? " · overdue " + info.overdueDays + " day(s)" : "")));
        const g = el("div", "grid grid-cols-3 gap-2 text-center");
        [["Monthly fee", rs(info.monthlyFee)], ["Total due", rs(info.totalDue)], ["Part-payment held", rs(info.credit)]].forEach(([k, v]) => {
          const c = el("div", "rounded-lg border border-gray-200 p-2"); c.appendChild(el("div", "text-[11px] text-gray-500", k)); c.appendChild(el("b", "text-gray-800", v)); g.appendChild(c);
        });
        b.appendChild(g);
        amt = field(b, "Amount received (₹)", input("number", info.totalDue || info.monthlyFee || ""));
        disc = field(b, "Discount / waive (₹, optional)", input("number"));
        method = field(b, "Payment method", methodSelect());
        b.appendChild(el("p", "text-xs text-gray-500", "Payments clear the oldest unpaid month first. Paying a full month moves the paid-until date forward by one month."));
      },
      actions: [{ label: "Cancel" }, {
        label: "Record payment", cls: "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700",
        onClick: async () => {
          if (!(Number(amt.value) > 0 || Number(disc.value) > 0)) throw new Error("Enter the amount received");
          if (!(await confirmPay(info, amt.value || 0, disc.value || 0, method.value))) throw new Error("Payment not saved");
          const r = await api("/admin/billing/" + opts.membershipId, { method: "POST", body: { action: "pay", amountPaid: amt.value || 0, discount: disc.value || 0, paymentMethod: method.value, lastLogId: info.lastLogId, confirmRepeat: (info.today || []).length > 0 } });
          toast("Payment saved — membership renewed.");
          if (opts.onDone) opts.onDone();
          if (r.data && r.data.bill) setTimeout(() => showBill(r.data.bill, opts), 250);
        },
      }],
    });
  }

  /** Student left the center. opts: { name, studentId, membershipId, closed, removeAccount (default ticked?), onDone } */
  async function left(opts) {
    const canSettle = !!opts.membershipId && !opts.closed;
    let last, amt, disc, method, note, quote, remove, leaveBill = null;
    const preview = async () => {
      if (!canSettle || !last.value) return;
      try {
        const { data: q } = await api("/admin/billing/" + opts.membershipId, { method: "POST", body: { action: "leave", date: last.value, preview: true } });
        const lines = ["Paid until: " + day(q.paidUntil) + " · Last day: " + day(q.lastDay),
          "Extra days used: " + q.extraDays + " × (" + rs(q.monthlyFee) + " ÷ days in month) = " + rs(q.prorata)];
        if (Number(q.balance)) lines.push(q.balance > 0 ? "Advance / part-payment held: −" + rs(q.balance) : "Old unpaid amount: +" + rs(-q.balance));
        lines.push(q.refund ? "➜ Center returns " + rs(q.refund) + " to the student." : q.owed ? "➜ Student must pay " + rs(q.owed) : "➜ Nothing is owed — fully settled.");
        quote.innerHTML = lines.map((l, i) => i === lines.length - 1 ? "<b>" + l + "</b>" : l).join("<br>");
        amt.value = q.owed || 0;
      } catch (e) { quote.textContent = e.message; }
    };
    modal({
      icon: "🚪", title: "Student left — " + opts.name, tone: "amber",
      build: (b) => {
        if (canSettle) {
          b.appendChild(el("p", "", "This settles the final fee, closes the membership and frees the seat. The account and history are kept unless you also remove it below."));
          last = field(b, "Last day the seat was used", input("date", todayStr()));
          last.addEventListener("change", preview);
          quote = el("div", "rounded-lg bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-900", "Calculating…"); b.appendChild(quote);
          amt = field(b, "Amount received now (₹)", input("number", 0));
          disc = field(b, "Discount / waive (₹, optional)", input("number"));
          method = field(b, "Payment method", methodSelect());
          note = field(b, "Note (optional)", input("text")); note.maxLength = 200;
        } else {
          b.appendChild(el("p", "", opts.membershipId ? "This student's membership is already closed." : "This student has no membership."));
        }
        const lab = el("label", "flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-800");
        remove = el("input"); remove.type = "checkbox"; remove.className = "mt-0.5"; remove.checked = !!opts.removeAccount;
        const t = el("span"); t.innerHTML = "<b>Also remove this student from the center</b><br><span class='text-xs'>Moves the account to Deleted accounts for 30 days (restorable). Leave unticked to keep the student's account and history.</span>";
        lab.append(remove, t); b.appendChild(lab);
      },
      actions: [{ label: "Cancel" }, {
        label: "Confirm — student left", cls: "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700",
        onClick: async () => {
          if (!canSettle && !remove.checked) throw new Error("Nothing to do — tick “remove from center” or cancel.");
          if (canSettle) {
            if (!last.value) throw new Error("Choose the last day");
            const r = await api("/admin/billing/" + opts.membershipId, { method: "POST", body: { action: "leave", removing: remove.checked, date: last.value, amountPaid: amt.value || 0, discount: disc.value || 0, paymentMethod: method.value, note: note.value } });
            leaveBill = r.data && r.data.bill;
          }
          if (remove.checked) {
            await api("/admin/students/" + opts.studentId, { method: "DELETE", body: { reason: "Left the center", allowSelfRestore: true } });
            toast(opts.name + " left — membership closed and removed from the center.");
          } else {
            toast(opts.name + " marked as left — seat freed.");
          }
          if (opts.onDone) opts.onDone(!!remove.checked);
          if (leaveBill) setTimeout(() => showBill(leaveBill, opts), 250);
        },
      }],
    });
    preview();
  }

  /** One clear check for the day's first payment; three separate steps for any further one. */
  function confirmPay(info, amt, disc, how) {
    const what = `${rs(amt)} by ${how}${Number(disc) ? ` + ${rs(disc)} discount` : ""}`;
    const earlier = (info.today || []).map((t) => `${rs(t.amount)} at ${String(t.created_at).slice(11, 16)}`).join(", ");
    const steps = earlier
      ? [`Already recorded today: ${earlier}. Is this a NEW, separate payment?`, `Have you actually received ${what}?`, `Final check: type the amount ${Number(amt)} to save it.`]
      : [`Save ${what}?`];
    return new Promise((done) => {
      const o = document.createElement("div");
      o.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(15,23,42,.6);display:flex;align-items:center;justify-content:center;padding:16px";
      document.body.appendChild(o);
      const end = (v) => { o.remove(); done(v); };
      const show = (i) => {
        const type = steps.length === 3 && i === 2;
        o.innerHTML = `<div role="dialog" aria-modal="true" style="background:#fff;color:#0f172a;border-radius:14px;padding:20px;max-width:380px;width:100%">
          <div style="font-size:12px;color:#64748b">${steps.length > 1 ? `Step ${i + 1} of 3` : "Confirm payment"}</div>
          <p style="margin:8px 0 14px;font-weight:700"></p>
          ${type ? '<input inputmode="decimal" style="width:100%;border:1px solid #cbd5e1;border-radius:8px;padding:8px;margin-bottom:12px">' : ""}
          <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" data-n style="padding:8px 14px;border:1px solid #cbd5e1;border-radius:8px">Cancel</button>
          <button type="button" data-y style="padding:8px 14px;border-radius:8px;background:#4f46e5;color:#fff;font-weight:700">${i === steps.length - 1 ? "✅ Save payment" : "Yes, next →"}</button></div></div>`;
        o.querySelector("p").textContent = steps[i];
        const box = o.querySelector("input"), y = o.querySelector("[data-y]");
        if (box) { y.disabled = true; y.style.opacity = ".4"; box.oninput = () => { y.disabled = Number(box.value) !== Number(amt); y.style.opacity = y.disabled ? ".4" : "1"; }; box.focus(); }
        o.querySelector("[data-n]").onclick = () => end(false);
        // short pause so a fast double click cannot run through two steps
        y.onclick = () => { if (i === steps.length - 1) return end(true); show(i + 1); const n = o.querySelector("[data-y]"); if (!n.disabled) { n.disabled = true; setTimeout(() => (n.disabled = false), 700); } };
      };
      show(0);
    });
  }

  window.StudentActions = { renew, left, showBill, confirmPay };
})();
