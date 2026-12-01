export function inicializarTilt3d(selector = "[data-tilt]") {
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (!finePointer.matches || reducedMotion.matches) return;

  document.querySelectorAll(selector).forEach((card) => {
    let frame = 0;
    let rotateX = 0;
    let rotateY = 0;
    let glareX = 50;
    let glareY = 50;

    const applyTransform = () => {
      frame = 0;
      card.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
      card.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
      card.style.setProperty("--glare-x", `${glareX.toFixed(1)}%`);
      card.style.setProperty("--glare-y", `${glareY.toFixed(1)}%`);
    };

    const reset = () => {
      rotateX = 0;
      rotateY = 0;
      glareX = 50;
      glareY = 50;
      if (!frame) frame = window.requestAnimationFrame(applyTransform);
    };

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse") return;
      if (event.target.closest("button, input, select, textarea, a, label")) {
        reset();
        return;
      }

      const bounds = card.getBoundingClientRect();
      const horizontal = (event.clientX - bounds.left) / bounds.width;
      const vertical = (event.clientY - bounds.top) / bounds.height;
      rotateY = (horizontal - 0.5) * 7;
      rotateX = (0.5 - vertical) * 6;
      glareX = horizontal * 100;
      glareY = vertical * 100;
      if (!frame) frame = window.requestAnimationFrame(applyTransform);
    }, { passive: true });

    card.addEventListener("pointerleave", reset, { passive: true });
    card.addEventListener("pointercancel", reset, { passive: true });
  });
}
