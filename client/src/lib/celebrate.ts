export function celebrateSuccess() {
  const overlay = document.createElement("div");
  overlay.style.cssText = `
    position: fixed; inset: 0; z-index: 9999;
    display: flex; align-items: center; justify-content: center;
    pointer-events: none;
  `;

  const circle = document.createElement("div");
  circle.style.cssText = `
    width: 88px; height: 88px; border-radius: 50%;
    background: linear-gradient(135deg, #10b981, #059669);
    display: flex; align-items: center; justify-content: center;
    box-shadow: 0 8px 32px rgba(16, 185, 129, 0.4);
    animation: celebrateScale 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
  `;

  circle.innerHTML = `<svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;

  overlay.appendChild(circle);

  if (!document.getElementById("celebrate-keyframes")) {
    const style = document.createElement("style");
    style.id = "celebrate-keyframes";
    style.textContent = `
      @keyframes celebrateScale {
        0% { transform: scale(0); opacity: 0; }
        50% { transform: scale(1.1); opacity: 1; }
        70% { transform: scale(1); opacity: 1; }
        100% { transform: scale(1); opacity: 0; }
      }
    `;
    document.head.appendChild(style);
  }

  document.body.appendChild(overlay);
  setTimeout(() => overlay.remove(), 900);
}
