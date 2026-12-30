/* Auto-changing banners and a tap-to-enlarge gallery. */
(function () {
  setInterval(() => document.querySelectorAll("[data-carousel]").forEach((box) => {
    const n = box.children.length;
    if (n < 2 || box.matches(":hover") || document.hidden) return;
    const next = (Math.round(box.scrollLeft / box.clientWidth) + 1) % n;
    box.scrollTo({ left: next * box.clientWidth, behavior: "smooth" });
  }), 3500);
  document.addEventListener("click", (e) => {
    const img = e.target.closest("img[data-zoom]");
    if (!img) return;
    const v = document.createElement("div");
    v.style.cssText = "position:fixed;inset:0;z-index:9999;background:rgba(2,6,23,.92);display:grid;place-items:center;padding:16px;cursor:zoom-out";
    const big = document.createElement("img"); big.src = img.src; big.alt = img.alt; big.style.cssText = "max-width:100%;max-height:92vh;border-radius:12px";
    v.append(big); v.onclick = () => v.remove(); document.body.append(v);
  });
})();
