/* Login & devices: the signed-in person's own account only. */
(function () {
  const root = document.getElementById("my-devices");
  if (!root) return;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  const when = (t) => new Date(t * 1000).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
  const device = (ua = "") => {
    const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iPhone / iPad" : /Windows/.test(ua) ? "Windows" : /Mac/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Unknown device";
    const br = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "App";
    return os + " · " + br;
  };
  const card = 'style="border:1px solid #e2e8f0;border-radius:14px;padding:12px;margin-top:8px;background:#fff;color:#0f172a;display:flex;gap:10px;justify-content:space-between;align-items:center;flex-wrap:wrap"';
  const btn = 'type="button" style="border:1px solid #fecaca;color:#dc2626;border-radius:10px;padding:7px 14px;font-weight:700;font-size:13px"';

  async function load() {
    try {
      const { data } = await api("/account/sessions");
      const small = 'style="font-size:12.5px;color:#475569;line-height:1.8"';
      const info = (x, extra) => `<div ${small}>📍 ${esc(x.place || "Location not available")}<br>🌐 IP ${esc(x.ip)}<br>${extra}</div>`;
      root.innerHTML = `<h3 style="font-weight:800;font-size:17px">🛡️ Where you’re logged in (${data.devices.length})</h3>` +
        data.devices.map((d) => `<div ${card}><div><b>${esc(device(d.user_agent))}</b>${d.current ? ' <span style="color:#16a34a;font-size:12px;font-weight:700">● This device</span>' : ""}${info(d, `Signed in ${when(d.created)}<br>Last active ${when(d.last_seen)}`)}</div><button ${btn} data-out="${d.current ? "me" : Number(d.id)}">Log out</button></div>`).join("") +
        `<p style="margin-top:12px"><button ${btn} data-out="others">Log out all other devices</button></p>
         <p ${small}>Location is estimated from the internet connection, so it can show a nearby city instead of yours.</p>` +
        ((data.signedOut || []).length ? `<h3 style="font-weight:800;margin-top:18px">Signed out devices</h3>` + data.signedOut.map((d) => `<div ${card}><div><b>${esc(device(d.user_agent))}</b>${info(d, `Signed in ${when(d.created)}<br>Last active ${when(d.last_seen)}`)}</div></div>`).join("") : "") +
        `<h3 style="font-weight:800;margin-top:18px">Recent login activity</h3>` +
        data.history.map((h) => `<div ${card}><div><b>${h.event === "login_success" ? "✅ Signed in" : "❌ Failed attempt"}</b> · ${esc(device(h.user_agent))}${info(h, when(h.ts))}</div></div>`).join("");
      root.querySelectorAll("[data-out]").forEach((b) => (b.onclick = async () => {
        if (b.dataset.sure !== "1") { b.dataset.sure = "1"; b.textContent = "Tap again to confirm"; return; }
        b.disabled = true;
        const id = b.dataset.out;
        try { if (id === "me") { await api("/auth/logout", { method: "POST" }); location.href = "/login.html"; return; }
          await api(id === "others" ? "/account/sessions/logout-others" : `/account/sessions/${id}/logout`, { method: "POST" }); load(); }
        catch (e) { b.disabled = false; b.textContent = e.message; }
      }));
    } catch (e) { root.textContent = e.message; }
  }
  load();
})();
