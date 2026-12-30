(() => {
  const box = document.getElementById("students-body");
  const st = document.createElement("style");
  st.textContent = `.dx-stl.grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:12px}
  .dx-stl.grid .dx-sth{display:none!important}
  .dx-stl.grid>:not(.dx-st){grid-column:1/-1}
  .dx-stl.grid .dx-st{display:grid!important;grid-template-columns:1fr 1fr!important;grid-template-areas:none!important;gap:12px;align-content:start;margin:0;padding:16px}
  .dx-stl.grid .dx-st>div{grid-area:auto!important;min-width:0;text-align:left}
  .dx-stl.grid .dx-st .c-id,.dx-stl.grid .dx-st .c-act{grid-column:1/-1!important}
  .dx-stl.grid .dx-st i{display:block!important;font-size:11px;color:#64748b;font-style:normal}`;
  document.head.appendChild(st);
  const bar = document.createElement("div");
  bar.style.cssText = "display:flex;justify-content:flex-end;gap:6px;margin-top:10px";
  let view = "list";
  try { view = localStorage.getItem("studentsView") || "list"; } catch (e) {}
  const set = (v) => {
    box.classList.toggle("grid", v === "grid");
    [...bar.children].forEach((b) => { const on = b.dataset.v === v; b.style.background = on ? "#4f46e5" : "#fff"; b.style.color = on ? "#fff" : "#334155"; b.setAttribute("aria-pressed", on); });
    try { localStorage.setItem("studentsView", v); } catch (e) {}
  };
  for (const [v, t] of [["list", "☰ List"], ["grid", "▦ Grid"]]) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.v = v; b.textContent = t;
    b.style.cssText = "padding:7px 14px;border:1px solid #cbd5e1;border-radius:10px;font-weight:700";
    b.onclick = () => set(v);
    bar.appendChild(b);
  }
  box.before(bar); set(view);
})();
