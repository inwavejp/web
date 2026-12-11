(() => {
  const stage = document.getElementById("wave-stage");
  if (!stage) return;
  const canvas = stage.querySelector("canvas");
  const pen = canvas.getContext("2d", { alpha: false });
  const backdrop = document.createElement("canvas");
  const print = backdrop.getContext("2d", { alpha: false });
  if (!pen || !print || !window.ResizeObserver || !window.IntersectionObserver) return;

  const tools = stage.querySelector(".wave-tools");
  const toggle = stage.querySelector(".wave-toggle");
  const key = stage.querySelector(".wave-key");
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = 2 * Math.PI;
  const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, strength: 0, inside: false };
  let ripples = [];
  let releaseTimer;
  let width = 0;
  let height = 0;
  let threads = [];
  let sections = [];
  let faceInk;
  let blueInk;
  let visible = false;
  let playing = !motionPreference.matches;
  let frame = 0;
  let lastPaint = 0;
  let time = 0;

  // A static print behind the glass supplies the pixels that the surface refracts.
  function printBackdrop() {
    const tint = print.createLinearGradient(0, height, width, 0);
    tint.addColorStop(0, "#f5f9ff");
    tint.addColorStop(0.48, "#e2edff");
    tint.addColorStop(1, "#abc9ff");
    print.fillStyle = tint;
    print.fillRect(0, 0, width, height);
    print.font = '520 100px "Inter Tight", sans-serif';
    print.letterSpacing = "-5px";
    const fontSize = Math.min(height * 0.79, width * 0.60 / print.measureText("inwave.").width * 100);
    print.font = '520 ' + fontSize + 'px "Inter Tight", sans-serif';
    print.letterSpacing = -fontSize * 0.05 + "px";
    print.fillStyle = "#03153d";
    print.fillText("inwave.", width * 0.055, height * (width / height > 2.6 ? 0.65 : 0.61));
  }

  function threadInk(v, index) {
    const blue = v > 0.32 && v < 0.51;
    const stops = blue
      ? ["#2a559270", "#a4cdffcd", "#fff", "#568de7cc", "#456bc2bc", "#92bfffbb"]
      : ["#5c89ae72", "#bad9ffb5", "#ffffffde", "#96b9ee92", "#446ca782", "#eefaefa8"];
    const gradient = pen.createLinearGradient(0, 0, width, 0);
    const positions = [0, 0.20, 0.40, 0.57, 0.78, 1];
    stops.forEach((color, i) => gradient.addColorStop(positions[i], color));
    return {
      v, arch: 1 - v * v, ink: gradient,
      weight: (blue || index % 7 === 0 ? 1.4 : 0.82) * Math.max(0.8, Math.min(1, height / 245)),
    };
  }

  function sizeCanvas() {
    const box = stage.getBoundingClientRect();
    const density = Math.min(window.devicePixelRatio || 1, 2);
    if (!box.width || !box.height) return;
    width = box.width;
    height = box.height;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    pen.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    backdrop.width = canvas.width;
    backdrop.height = canvas.height;
    print.setTransform(canvas.width / width, 0, 0, canvas.height / height, 0, 0);
    printBackdrop();
    const samples = Math.max(80, Math.round(width / 6));
    const count = Math.round(Math.max(10, Math.min(20, height / 18)));
    sections = Array.from({ length: samples + 1 }, (_, i) => ({ u: i / samples }));
    threads = Array.from({ length: count }, (_, i) => threadInk(2 * i / (count - 1) - 1, i));
    faceInk = pen.createLinearGradient(0, 0, width, 0);
    faceInk.addColorStop(0, "#5e95d64a");
    faceInk.addColorStop(0.27, "#f3faff62");
    faceInk.addColorStop(0.52, "#5f91d659");
    faceInk.addColorStop(0.68, "#f4faff6e");
    faceInk.addColorStop(1, "#446eb63b");
    blueInk = pen.createLinearGradient(0, 0, width, height);
    blueInk.addColorStop(0, "#709ed630");
    blueInk.addColorStop(0.58, "#b7dcff5c");
    blueInk.addColorStop(1, "#466db930");
    paint();
    stage.dataset.live = "";
  }

  // Each section is a shallow curved cross-section. Rotate it in depth before
  // projecting its edges and its bowed middle into the plane of the canvas.
  function shape(section) {
    const u = section.u;
    const distance = u - pointer.x;
    const reach = Math.exp(-distance * distance * 43) * pointer.strength;
    const swing = Math.sin(time * 0.54);
    const drift = Math.sin(time * 0.39 + u * 2.9);
    const wave = Math.sin(tau * (u * 1.18 - 0.09) + swing * 0.16);
    let pulse = 0;
    for (const ripple of ripples) {
      const front = Math.abs(u - ripple.x) - ripple.age * 0.60;
      pulse += Math.exp(-front * front * 180) * Math.cos(front * 22) * (1 - ripple.age / 2.1);
    }
    pulse = Math.max(-1, Math.min(1.4, pulse));

    const margin = -width * 0.045;
    const twist = -0.80 + 5.68 * u - 0.72 * Math.sin(tau * (u - 0.03))
      + 0.18 * Math.sin(tau * (1.8 * u + 0.06)) + 0.34 * drift + reach * 0.96 + pulse * 0.80;
    const spread = height * (0.087 + 0.074 * Math.sin(Math.PI * u) + reach * 0.06);
    const cosine = Math.cos(twist);
    const sine = Math.sin(twist);
    section.x = margin + (width - 2 * margin) * u;
    section.y = height * (0.73 - 0.24 * u - 0.156 * wave + 0.026 * drift
      + reach * (pointer.y - 0.5) * 0.43 - pulse * 0.12);
    section.edgeX = spread * (0.76 * sine + 0.11 * cosine);
    section.edgeY = spread * (cosine - 0.25 * sine);
    section.bowX = spread * 0.42 * cosine;
    section.bowY = spread * -0.42 * (sine + 0.25 * cosine);
    section.refractX = height * (0.052 * sine + 0.049 * pulse);
    section.refractY = Math.max(0, Math.min(height * 0.145,
      section.y * 0.15 + height * (0.043 * cosine - 0.012 + 0.021 * reach + 0.018 * pulse)));
  }

  function point(section, v, arch) {
    pen.lineTo(section.x + section.edgeX * v + section.bowX * arch,
      section.y + section.edgeY * v + section.bowY * arch);
  }

  function bandPath(from, to) {
    pen.beginPath();
    for (const section of sections) point(section, from, 1 - from * from);
    for (let i = sections.length - 1; i >= 0; i--) point(sections[i], to, 1 - to * to);
    pen.closePath();
  }

  function lightRipples() {
    const radius = width * 0.065;
    for (const ripple of ripples) {
      const distance = ripple.age * 0.60;
      for (const u of [ripple.x - distance, ripple.x + distance]) {
        const x = (u * 1.09 - 0.045) * width;
        if (x < -radius || x > width + radius) continue;
        const glow = pen.createLinearGradient(x - radius, 0, x + radius, 0);
        glow.addColorStop(0, "rgba(234, 249, 255, 0)");
        glow.addColorStop(0.5, "rgba(234, 249, 255, " + (1 - ripple.age / 2.1) * 0.60 + ")");
        glow.addColorStop(1, "rgba(234, 249, 255, 0)");
        pen.fillStyle = glow;
        pen.fillRect(x - radius, 0, radius * 2, height);
      }
    }
  }

  function paint() {
    pen.drawImage(backdrop, 0, 0, width, height);
    for (const section of sections) shape(section);

    // Magnify narrow slices of the actual lettering inside the curved silhouette.
    // Vary the sample offset with its surface angle, including incoming ripples.
    bandPath(-1, 1);
    pen.save();
    pen.clip();
    const strip = width / (sections.length - 1);
    const scaleX = backdrop.width / width;
    const scaleY = backdrop.height / height;
    for (let i = 0; i < sections.length - 1; i++) {
      const x = i * strip;
      const s = sections[i];
      const next = sections[i + 1];
      const sampleX = Math.max(0, Math.min(width - 1, x + s.refractX));
      const endX = Math.min(width, x + strip + next.refractX);
      const shear = (s.refractY - next.refractY) / (strip * 0.85);
      pen.setTransform(scaleX, shear * scaleY, 0, scaleY, x * scaleX, 0);
      pen.drawImage(backdrop, sampleX * scaleX, s.refractY * scaleY,
        Math.max(1, endX - sampleX) * scaleX, backdrop.height * 0.85, 0, 0, strip + 0.35, height);
    }
    pen.setTransform(scaleX, 0, 0, scaleY, 0, 0);
    pen.fillStyle = faceInk;
    pen.fillRect(0, 0, width, height);
    lightRipples();
    pen.restore();
    bandPath(0.32, 0.51);
    pen.fillStyle = blueInk;
    pen.fill();
    pen.lineJoin = "round";
    pen.lineCap = "round";
    for (const thread of threads) {
      pen.strokeStyle = thread.ink;
      pen.lineWidth = thread.weight;
      pen.beginPath();
      for (const section of sections) point(section, thread.v, thread.arch);
      pen.stroke();
    }
  }

  function tick(now) {
    if (!lastPaint || now - lastPaint >= 1000 / 30 - 1) {
      const dt = lastPaint ? Math.min((now - lastPaint) / 1000, 0.1) : 0;
      lastPaint = now;
      time += dt;
      for (const ripple of ripples) ripple.age += dt;
      if (ripples.length && ripples[0].age >= 2.1) ripples = ripples.filter(r => r.age < 2.1);
      const ease = 1 - Math.exp(-dt * 11);
      pointer.x += (pointer.targetX - pointer.x) * ease;
      pointer.y += (pointer.targetY - pointer.y) * ease;
      pointer.strength += ((pointer.inside ? 1 : 0) - pointer.strength) * ease;
      paint();
    }
    frame = requestAnimationFrame(tick);
  }

  function syncMotion() {
    cancelAnimationFrame(frame);
    lastPaint = 0;
    if (playing && visible && !document.hidden) frame = requestAnimationFrame(tick);
    stage.toggleAttribute("data-paused", !playing);
    const label = playing ? "波の動きを一時停止" : "波の動きを再生";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
  }

  function track(event) {
    const box = canvas.getBoundingClientRect();
    pointer.targetX = (event.clientX - box.left) / box.width;
    pointer.targetY = (event.clientY - box.top) / box.height;
    pointer.inside = true;
  }
  function release() { pointer.inside = false; }
  function sendWave(x) {
    if (playing) {
      if (ripples.length === 3) ripples.shift();
      ripples.push({ x, age: 0 });
    } else {
      time += 1.9;
      ripples = [{ x, age: 0.55 }];
      paint();
    }
  }
  function strikeKey() {
    const bounds = key.getBoundingClientRect();
    const box = stage.getBoundingClientRect();
    sendWave((bounds.left + bounds.width / 2 - box.left) / box.width);
    key.dataset.struck = "";
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(() => key.removeAttribute("data-struck"), 165);
  }
  key.addEventListener("click", strikeKey);
  key.addEventListener("pointermove", event => {
    if (!playing || event.pointerType !== "mouse") return;
    const box = key.getBoundingClientRect();
    key.style.setProperty("--tilt-x", (0.5 - (event.clientY - box.top) / box.height) * 14 + "deg");
    key.style.setProperty("--tilt-y", ((event.clientX - box.left) / box.width - 0.5) * 15 + "deg");
  });
  key.addEventListener("pointerleave", () => {
    key.style.removeProperty("--tilt-x");
    key.style.removeProperty("--tilt-y");
  });
  document.addEventListener("keydown", event => {
    if (event.key === "~" && !event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey
      && visible && !event.target.closest?.("input, textarea, [contenteditable=true]")) strikeKey();
  });
  canvas.addEventListener("pointermove", track);
  canvas.addEventListener("pointerdown", event => {
    track(event);
    sendWave(pointer.targetX);
  });
  canvas.addEventListener("pointerup", event => { if (event.pointerType !== "mouse") release(); });
  canvas.addEventListener("pointerleave", release);
  canvas.addEventListener("pointercancel", release);
  toggle.addEventListener("click", () => { playing = !playing; syncMotion(); });
  motionPreference.addEventListener("change", () => { playing = !motionPreference.matches; syncMotion(); });
  document.addEventListener("visibilitychange", syncMotion);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncMotion();
  }).observe(stage);
  new ResizeObserver(sizeCanvas).observe(stage);
  sizeCanvas();
  document.fonts?.ready.then(sizeCanvas);
  key.hidden = false;
  tools.hidden = false;
  syncMotion();
})();
