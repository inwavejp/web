const glassHero = document.querySelector(".glass-hero");
const pointerMotion = window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)");

function followLight(event) {
  const bounds = glassHero.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width - 0.5;
  const y = (event.clientY - bounds.top) / bounds.height - 0.5;
  glassHero.style.setProperty("--light-x", `${(x * 16).toFixed(1)}px`);
  glassHero.style.setProperty("--light-y", `${(y * 8).toFixed(1)}px`);
}

function centerLight() {
  glassHero.style.removeProperty("--light-x");
  glassHero.style.removeProperty("--light-y");
}

function syncPointerMotion() {
  if (pointerMotion.matches) {
    glassHero.addEventListener("pointermove", followLight);
    glassHero.addEventListener("pointerleave", centerLight);
  } else {
    glassHero.removeEventListener("pointermove", followLight);
    glassHero.removeEventListener("pointerleave", centerLight);
    centerLight();
  }
}

pointerMotion.addEventListener("change", syncPointerMotion);
syncPointerMotion();
