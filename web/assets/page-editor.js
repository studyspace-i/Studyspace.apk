(function () {
  const $ = (id) => document.getElementById(id);
  const el = (t, text, cls) => { const e = document.createElement(t); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const csrf = () => decodeURIComponent((document.cookie.match(/(?:^|; )csrf_token=([^;]*)/) || [])[1] || "");
  async function call(path, method, body) {
    const form = body instanceof FormData;
    const headers = { "X-CSRF-Token": csrf() };
    if (body && !form) headers["Content-Type"] = "application/json";
    const r = await fetch("/api" + path, { method: method || "GET", credentials: "include", headers, body: body && !form ? JSON.stringify(body) : body });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.success === false) throw new Error(j.message || "Request failed");
    return j.data;
  }
  const note = (m) => (window.toast ? window.toast(m) : console.log(m));
  const fail = (e) => (window.toast ? window.toast(e.message, "error") : console.error(e));
  let editing = 0;
  function edit(p) {
    editing = p ? p.id : 0;
    $("pp-title").value = p ? p.title : ""; $("pp-body").value = p ? p.body : "";
    $("pp-del").classList.toggle("hidden", !p);
  }
  async function load() {
    const d = await call("/admin/center/page");
    if ($("pp-open")) {
      $("pp-open").href = "/center.html?org=" + d.org;
      const list = $("pp-list"); list.textContent = "";
      [null].concat(d.pages).forEach((p) => { const b = el("button", p ? p.title : "+ New page", "btn btn-g btn-sm"); b.type = "button"; b.onclick = () => edit(p); list.append(b); });
    }
    const box = $("rv");
    if (box) {
      box.hidden = false; box.textContent = "";
      box.append(el("h2", "Ratings and messages about your center"));
      if (!d.reviews.length) box.append(el("p", "No messages yet."));
      d.reviews.forEach((v) => {
        const pub = Number(v.is_public) === 1;
        const row = el("div"); row.style.cssText = "border-top:1px solid #e2e8f0;padding:10px 0";
        const b = el("button", pub ? "Public. Make private" : "Private. Make public"); b.type = "button";
        b.style.cssText = "margin-top:6px;border:1px solid #1e3a8a;border-radius:8px;padding:5px 12px;font-weight:700;color:#1e3a8a";
        b.onclick = () => call("/admin/center/reviews/" + v.id, "PUT", { public: !pub }).then(load).catch(fail);
        row.append(el("strong", v.name + " · " + "★".repeat(v.rating)), el("p", v.message), b);
        box.append(row);
      });
    }
  }
  if ($("pp-save")) {
    $("pp-save").onclick = () => call("/admin/center/pages", "POST", { id: editing, title: $("pp-title").value, body: $("pp-body").value }).then(() => { note("Page saved"); edit(null); return load(); }).catch(fail);
    $("pp-del").onclick = () => call("/admin/center/pages/" + editing, "DELETE").then(() => { edit(null); return load(); }).catch(fail);
    $("pp-gal").onclick = () => $("pp-gal-file").click();
    $("pp-gal-file").onchange = async (e) => {
      const files = Array.from(e.target.files); e.target.value = ""; let n = 0;
      try { for (const f of files) { const fd = new FormData(); fd.append("image", f); await call("/admin/content/gallery", "POST", fd); n++; } note(n + " photos added"); }
      catch (err) { fail(err); }
    };
  }
  load().catch(fail);
})();
