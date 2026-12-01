window.addEventListener("load", () => {
  let scale = 1;
  let baseWidth = 0;
  let baseHeight = 0;

  const isDark = () => {
    const htmlClass = document.documentElement.className;
    const bodyClass = document.body.className;
    return /navy|ayu|coal|dark/i.test(htmlClass + " " + bodyClass);
  };

  const overlay = document.createElement("div");
  overlay.style.cssText =
    "display:none;position:fixed;inset:0;background:rgba(0,0,0,0.85);z-index:9999;flex-direction:column;align-items:center;justify-content:center;padding:24px;";
  overlay.innerHTML = `
    <div id="mz-toolbar" style="margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap;">
      <button id="mz-in" style="padding:6px 12px;cursor:pointer;">+ Zoom In</button>
      <button id="mz-out" style="padding:6px 12px;cursor:pointer;">- Zoom Out</button>
      <button id="mz-reset" style="padding:6px 12px;cursor:pointer;">Reset (100%)</button>
      <button id="mz-close" style="padding:6px 12px;cursor:pointer;">Close (Esc)</button>
    </div>
    <div id="mz-stage" style="overflow:auto;max-width:95vw;max-height:85vh;padding:24px;border-radius:8px;box-sizing:border-box;"></div>
  `;
  document.body.appendChild(overlay);

  const stage = document.getElementById("mz-stage");

  const applyScale = () => {
    const svg = stage.querySelector("svg");
    if (!svg || !baseWidth || !baseHeight) return;
    svg.style.width = `${Math.round(baseWidth * scale)}px`;
    svg.style.height = `${Math.round(baseHeight * scale)}px`;
    svg.style.maxWidth = "none";
    svg.style.maxHeight = "none";
  };

  document.getElementById("mz-in").onclick = () => {
    scale = Math.min(4, +(scale + 0.25).toFixed(2));
    applyScale();
  };
  document.getElementById("mz-out").onclick = () => {
    scale = Math.max(0.5, +(scale - 0.25).toFixed(2));
    applyScale();
  };
  document.getElementById("mz-reset").onclick = () => {
    scale = 1;
    applyScale();
  };

  const close = () => {
    overlay.style.display = "none";
    stage.innerHTML = "";
    scale = 1;
  };
  document.getElementById("mz-close").onclick = close;
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });

  document.querySelectorAll(".mermaid svg, pre.mermaid svg").forEach((svg) => {
    svg.style.cursor = "zoom-in";
    svg.addEventListener("click", () => {
      scale = 1;
      const dark = isDark();
      stage.style.background = dark ? "#1a1b26" : "#ffffff";
      stage.style.color = dark ? "#e5e7eb" : "#111827";

      const clone = svg.cloneNode(true);
      clone.removeAttribute("style");

      // Determine true dimensions from viewBox, bounding rect, or getBBox
      const vb = clone.viewBox && clone.viewBox.baseVal;
      const rect = svg.getBoundingClientRect();
      if (vb && vb.width > 0 && vb.height > 0) {
        baseWidth = vb.width;
        baseHeight = vb.height;
      } else if (rect.width > 0 && rect.height > 0) {
        baseWidth = rect.width;
        baseHeight = rect.height;
      } else {
        baseWidth = 800;
        baseHeight = 500;
      }

      // Ensure viewBox is set so scaling resizes vector graphics cleanly
      if (!clone.getAttribute("viewBox")) {
        clone.setAttribute("viewBox", `0 0 ${baseWidth} ${baseHeight}`);
      }

      stage.innerHTML = "";
      stage.appendChild(clone);
      applyScale();
      overlay.style.display = "flex";
    });
  });
});
