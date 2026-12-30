/* Fee statement: on-screen view, PDF, and share (WhatsApp, e-mail, any app). */
(() => {
  let data = null;
  const admin = location.pathname.includes('/admin/');
  const rs = n => 'Rs. ' + Number(n || 0).toFixed(2);
  const lib = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); });
  const el = (tag, text, css, parent) => { const e = document.createElement(tag); e.textContent = text; e.style.cssText = css; parent.appendChild(e); return e; };
  const sections = d => {
    const out = [['Summary', ['Item', 'Value'], [['Current monthly fee', rs(d.monthlyFee)], ['Paid until (next billing date)', d.paidUntil],
      ['Due now', rs(d.totalDue)], ['Advance credit', rs(d.credit)], ['Total paid so far', rs(d.totalPaid)]]]];
    (d.adjustments || []).forEach(a => out.push([`Fee change from ${a.effective_from}: ${rs(a.old_price)} to ${rs(a.new_price)}`, ['Calculation', 'Amount'], [
      [`Days at old fee: ${a.days_used}. Days at new fee: ${a.days_left}`, ''],
      [`Unused days credit (${a.days_left} days, old fee)`, '- ' + rs(a.credit)],
      [`Remaining days charge (${a.days_left} days, new fee)`, '+ ' + rs(a.charge)],
      ['Difference for this cycle', rs(a.charge - a.credit)],
      [+a.net >= 0 ? 'Extra to pay (added to balance, all affected days)' : 'Credit saved (all affected days)', rs(Math.abs(a.net))]]]));
    out.push(['Billing months', ['Month', 'Period', 'Status', 'Fee'], d.cycles.map(c => [c.no, `${c.from} to ${c.to}`, c.state, rs(c.amount)])]);
    return out;
  };
  async function pdf() {
    if (!window.jspdf) {
      await lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
      await lib('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
    }
    const doc = new window.jspdf.jsPDF();
    doc.text('Fee Statement', 14, 15);
    let y = 22;
    sections(data).forEach(([title, head, body]) => {
      if (y > 260) { doc.addPage(); y = 15; }
      doc.setFontSize(11); doc.text(title, 14, y);
      doc.autoTable({ startY: y + 3, head: [head], body });
      y = doc.lastAutoTable.finalY + 10;
    });
    return doc;
  }
  async function share(box) {
    const file = new File([(await pdf()).output('blob')], 'fee-statement.pdf', { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) return navigator.share({ files: [file], title: 'Fee Statement' });
    (await pdf()).save('fee-statement.pdf');
    el('p', 'PDF downloaded. Attach it in WhatsApp or e-mail.', 'margin:8px 0', box);
  }
  async function open() {
    if (!admin) data = (await api('/student/billing')).data;
    if (!data) return alert('No billing record yet.');
    const box = el('div', '', 'position:fixed;inset:0;z-index:9999;background:#fff;color:#111;overflow:auto;padding:16px;font:14px sans-serif', document.body);
    const btn = (label, fn) => el('button', label, 'margin:0 8px 8px 0;padding:8px 14px;border:1px solid #888;border-radius:6px', box).onclick = () => Promise.resolve(fn()).catch(e => { if (e.name !== 'AbortError') alert('Could not do that. Check your internet and try again.'); });
    btn('Close', () => box.remove());
    btn('Download PDF', async () => (await pdf()).save('fee-statement.pdf'));
    btn('Share (WhatsApp / e-mail)', () => share(box));
    sections(data).forEach(([title, head, body]) => {
      el('h3', title, 'margin:18px 0 6px;font-weight:700', box);
      const t = el('table', '', 'width:100%;border-collapse:collapse', box);
      [head, ...body].forEach(row => { const tr = el('tr', '', '', t); row.forEach(v => el('td', v, 'border:1px solid #ccc;padding:6px', tr)); });
    });
  }
  addEventListener('billing:data', e => { data = e.detail; });
  const b = el('button', 'Fee statement', 'position:fixed;right:16px;bottom:80px;z-index:999;padding:10px 16px;border-radius:999px;background:#4f46e5;color:#fff;border:0', document.body);
  b.onclick = () => open().catch(() => alert('Could not load the statement.'));
})();
