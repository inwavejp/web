(() => {
  const root = document.documentElement;
  const menu = document.querySelector(".menu-button");
  const nav = document.getElementById("navigation");

  function setMenu(open) {
    menu.setAttribute("aria-expanded", String(open));
    menu.firstChild.textContent = open ? "閉じる " : "メニュー ";
    menu.querySelector("use").setAttribute("href", open ? "assets/icons.svg#x" : "assets/icons.svg#menu");
    nav.classList.toggle("open", open);
  }

  menu.hidden = false;
  menu.addEventListener("click", () => {
    const opening = !nav.classList.contains("open");
    setMenu(opening);
    if (opening) nav.querySelector("a").focus({ preventScroll: true });
  });
  document.addEventListener("click", (event) => {
    if (nav.classList.contains("open") && !menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("open")) {
      setMenu(false);
      menu.focus();
    }
  });
  document.querySelector(".site-header").addEventListener("focusout", (event) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setMenu(false);
  });

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const illustrations = document.querySelectorAll(".example, .strengths-list");

  // Keep the resting artwork in the markup. Animations only run during a visit to a scene.
  function prepareIllustration(scene) {
    const effects = [];
    const ease = "cubic-bezier(.2,.74,.2,1)";
    function play(selector, keyframes, delay, duration, stagger = 0, easing = ease) {
      scene.querySelectorAll(selector).forEach((node, i) => {
        const motion = node.animate(keyframes, {
          delay: delay + i * stagger, duration, easing, fill: "backwards"
        });
        if (!scene.classList.contains("ready")) motion.pause();
        effects.push(motion);
      });
    }
    const rise = { opacity: [0, 1], translate: ["0 12px", "0 0"] };
    const reveal = { clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"] };
    const settle = { opacity: [.14, 1, 1], transform: ["translateY(-16px)", "translateY(2px)", "none"], offset: [0, .75, 1] };
    const trace = { strokeDasharray: ["1 1", "1 1"], strokeDashoffset: [1, 0] };

    if (scene.classList.contains("strengths-list")) {
      play(".layers > use", { transform: ["translate(-19px, 9px)", "none"] }, 60, 780);
      play(".layers > g", { transform: ["translate(19px, -9px)", "none"] }, 140, 780);
      play(".layers > path.accent-plane", settle, 650, 550);
      play(".blocks use:not(.accent-plane)", settle, 480, 460, 85);
      play(".blocks > path", { opacity: [0, 1] }, 1200, 280);
      play(".blocks .accent-plane", settle, 1370, 630);
      play(".support .guide", { opacity: [.18, 1] }, 900, 950);
      play(".support use:not(.guide, .orbit-trace)", trace, 840, 1150, 70, "ease-in-out");
      play(".orbit-trace", { strokeDashoffset: [0, -1], opacity: [0, 1, 1, 0] }, 1510, 1570, 0, "linear");
      play(".support path.accent-line", trace, 2590, 690);
      return effects;
    }

    // Each before/after sequence has the same transfer cue in the middle.
    play(":scope > .icon", {
      scale: [1, 1.1, 1], color: ["#0d0d10", "#3458dc", "#0d0d10"],
      boxShadow: ["0 0 0 0 #3458dc26", "0 0 0 4px #3458dc20", "0 0 0 13px #3458dc00"]
    }, 780, 760);
    switch (scene.id) {
      case "clients":
        play(".sheets > div", [
          { transform: "translateY(var(--stack-y, 0px)) scale(.94)", opacity: .35 },
          { opacity: 1 }
        ], 90, 780, 90);
        play(".ledger > div:not(.sample-head)", { opacity: [.15, 1], translate: ["-16px 0", "0 0"] }, 860, 480, 210);
        play(".phase", { scale: [.72, 1.06, 1], opacity: [0, 1, 1] }, 1030, 500, 210);
        break;
      case "billing":
        play(".paperwork .sample:last-child", { translate: ["-18% -12%", "0 0"] }, 150, 630);
        play(".digits", { width: ["0ch", "9ch"] }, 340, 840, 0, "steps(9)");
        play(".invoice strong", reveal, 970, 510);
        play(".copied", rise, 1320, 500);
        play(".copied .icon", { scale: [.6, 1.22, 1] }, 1470, 450);
        break;
      case "knowledge":
        play(".folders span", { opacity: [.18, 1], translate: ["-12px 0", "0 0"] }, 100, 440, 190);
        play(".answer > span", rise, 720, 460);
        play(".answer div .icon", { rotate: ["-90deg", "0deg"], scale: [.3, 1.2, 1] }, 1090, 580);
        play(".answer div span", reveal, 1190, 640, 0, "steps(8)");
        play(".answer small", rise, 1780, 460);
        break;
      case "website":
        play(".site-links + .icon", [
          { left: "25%", top: "32%" }, { left: "72%", top: "34%" },
          { left: "25%", top: "77%" }, { left: "48%", top: "44%" }
        ], 120, 1400, 0, "ease-in-out");
        play(".site-cta + .icon", { translate: ["6em -3.8em", "0 0"] }, 830, 880);
        play(".site-cta span", { scale: [1, .92, 1], boxShadow: ["0 0 0 0 #3458dc33", "0 0 0 4px #3458dc33", "0 0 0 12px #3458dc00"] }, 1580, 580);
        break;
    }
    return effects;
  }

  // Set the first frame at the edge of the viewport. Start once the drawing is readable.
  const prepared = new Map();
  function syncIllustrations() {
    for (const scene of illustrations) {
      const active = !reduced.matches && scene.classList.contains("in-view") &&
        !scene.closest(".is-story .proposal:not(.current)");
      const effects = prepared.get(scene);
      if (active && !effects) {
        prepared.set(scene, prepareIllustration(scene));
      } else if (!active && effects) {
        effects.forEach(a => a.cancel());
        prepared.delete(scene);
      } else if (effects && scene.classList.contains("ready")) {
        effects.forEach(a => { if (a.playState === "paused") a.play(); });
      }
    }
  }

  if ("IntersectionObserver" in window && Element.prototype.animate) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.classList.toggle("in-view", entry.isIntersecting);
        if (entry.intersectionRatio >= .5 || entry.boundingClientRect.height > innerHeight) {
          entry.target.classList.add("ready");
        }
        if (!entry.isIntersecting) entry.target.classList.remove("ready");
      }
      syncIllustrations();
    }, { threshold: [0, .5] });
    illustrations.forEach(scene => observer.observe(scene));
    reduced.addEventListener("change", syncIllustrations);
  }

  // The page itself drives the comparison. Never capture wheel, touch or keyboard input.
  function setupProposals() {
    const section = document.getElementById("solutions");
    const frame = section.querySelector(".solutions-frame");
    const proposals = [...frame.querySelectorAll(".proposal")];
    if (proposals.length < 2 || !CSS.supports("height", "1svh")) return;
    const track = frame.querySelector(".story-track");
    const segments = proposals.map(() => track.appendChild(document.createElement("span")));
    const header = document.querySelector(".site-header");
    const changes = proposals.length - 1;
    section.style.setProperty("--changes", changes);
    let pin, step, active, lastPosition;
    let pending = false;

    function update() {
      pending = false;
      if (!step) return;
      // The first and last examples also get reading time on entry and exit.
      const progress = (pin - section.getBoundingClientRect().top) / step + .5;
      const position = Math.max(0, Math.min(proposals.length, progress));
      if (position === lastPosition) return;
      lastPosition = position;
      const current = Math.min(changes, Math.floor(position));
      if (current !== active) {
        proposals.forEach((proposal, i) => {
          proposal.classList.toggle("current", i === current);
          proposal.classList.toggle("past", i < current);
          segments[i].style.setProperty("--fill", i < current ? 1 : 0);
        });
        active = current;
        syncIllustrations();
      }
      segments[current].style.setProperty("--fill", position - current);
    }

    function layout() {
      section.classList.add("is-story");
      const space = window.innerHeight - header.offsetHeight - frame.offsetHeight;
      // On short screens or with large text, keep all content reachable in normal flow.
      if (space < 16) {
        section.classList.remove("is-story");
        step = 0;
        syncIllustrations();
        return;
      }
      pin = header.offsetHeight + Math.floor(space / 2);
      section.style.setProperty("--pin", pin + "px");
      step = (section.offsetHeight - frame.offsetHeight) / changes;
      update();
      syncIllustrations();
    }

    layout();
    document.fonts.ready.then(layout);
    window.addEventListener("resize", layout);
    window.addEventListener("pageshow", layout);
    window.addEventListener("scroll", () => {
      if (!step || pending) return;
      pending = true;
      requestAnimationFrame(update);
    }, { passive: true });
  }
  setupProposals();

  const journey = document.querySelector(".journey");
  const canvas = document.getElementById("wave");
  const ctx = canvas.getContext("2d");
  const stages = [...journey.querySelectorAll(".stages a")];
  const steps = stages.map(link => document.getElementById(link.hash.slice(1)));
  const note = journey.querySelector(".annotation");
  const connections = document.querySelector(".connections");
  let progress = 1;
  let cursor = progress;
  let width, height, lineColors, bounds, ink;
  let animation = 0;

  if (!ctx) return;

  // A few shallow swells lead to a longer crest at the end of the timeline.
  const profile = [
    [0, .035], [.09, .09], [.15, .07], [.28, .22], [.35, .18],
    [.52, .43], [.61, .36], [.81, .7], [.87, .68], [1, 1]
  ];
  function waveHeight(x) {
    const next = profile.findIndex(([at]) => at >= x);
    if (next === 0) return profile[0][1];
    const [left, from] = profile[next - 1];
    const [right, to] = profile[next];
    const distance = (x - left) / (right - left);
    const blend = next === profile.length - 1
      ? distance * distance
      : (1 - Math.cos(Math.PI * distance)) / 2;
    return from + (to - from) * blend;
  }

  // The leading point, curve and progress rails all use the same horizontal scale.
  function draw(position, reveal = 1) {
    cursor = Math.min(1, Math.max(0, position));
    const stage = bounds.findIndex(end => cursor <= end);
    const step = stages[stage];
    const base = height - 1;
    const xAt = t => 5 + t * (width - 10);
    const yAt = t => base - (height - 63) * waveHeight(t);
    const marker = xAt(cursor);
    const y = yAt(cursor);
    const count = Math.max(1, Math.round(width / 11));
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = lineColors;
    ctx.lineWidth = 1.25;
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      const x = xAt(t);
      if (Math.abs(marker - x) < 2) continue;
      ctx.globalAlpha = t > reveal ? .26 : t > cursor ? .18 : .64;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, yAt(t));
      ctx.stroke();
    }

    // Keep the whole outline visible while the colour travels across it.
    function curve(end, stroke) {
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(xAt(0), yAt(0));
      for (let t = 3 / width; t < end; t += 3 / width) {
        ctx.lineTo(xAt(t), yAt(t));
      }
      ctx.lineTo(xAt(end), yAt(end));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 2;
    if (reveal < 1) curve(1, "#9faec4");
    curve(reveal, lineColors);

    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(marker, base);
    ctx.lineTo(marker, y);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(marker, y, 4, 0, 2 * Math.PI);
    ctx.fill();

    if (!step.classList.contains("selected")) {
      stages.forEach(item => item.classList.toggle("selected", step === item));
      note.querySelector("strong").textContent = "Step " + String(stage + 1).padStart(2, "0");
      note.querySelector("span").textContent = step.dataset.caption;
    }
    note.style.setProperty("--anchor", -cursor * 100 + "%");
    note.style.transform = "translate(" + cursor * width + "px," + Math.max(0, y - 62) + "px)";

    if (reveal === progress) return;
    progress = reveal;
    stages.forEach((item, i) => {
      const start = bounds[i - 1] || 0;
      const part = Math.max(0, Math.min(1, (reveal - start) / (bounds[i] - start)));
      item.style.setProperty("--progress", part);
      steps[i].style.setProperty("--progress", part);
      steps[i].classList.toggle("upcoming", reveal < start);
    });
  }

  function resizeWave() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    if (!width || !height) return;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    const rect = canvas.getBoundingClientRect();
    // On desktop the plot lines up with the five descriptions. Phones have compact links instead.
    const columns = stages[0].offsetWidth ? stages : steps;
    bounds = columns.map(item => (item.getBoundingClientRect().right - rect.left) / rect.width);
    bounds[bounds.length - 1] = 1;
    lineColors = ctx.createLinearGradient(0, 0, width, 0);
    ink = getComputedStyle(root).getPropertyValue("--ink").trim() || "#0d0d10";
    stages.forEach((item, i) => {
      const left = bounds[i - 1] || 0;
      const accent = getComputedStyle(item).getPropertyValue("--accent").trim();
      lineColors.addColorStop((left + bounds[i]) / 2, accent || ink);
    });
    const reveal = progress;
    progress = -1;
    draw(cursor, reveal);
    journey.classList.add("ready");
  }

  function selectPosition(x) {
    if (!bounds) return;
    cancelAnimationFrame(animation);
    animation = 0;
    draw(x);
  }
  function scrub(event) {
    const rect = canvas.getBoundingClientRect();
    selectPosition((event.clientX - rect.left) / rect.width);
  }
  // A stationary pointer can cross the graph during a scroll. Let the wipe finish first.
  canvas.addEventListener("pointermove", event => {
    if (progress === 1 && event.pointerType !== "touch") scrub(event);
  });
  canvas.addEventListener("click", scrub);
  function restore(event) {
    if (progress === 1 && event.pointerType === "mouse" && !journey.contains(document.activeElement)) selectPosition(1);
  }
  journey.addEventListener("pointerleave", restore);
  document.querySelector(".steps").addEventListener("pointerleave", restore);
  stages.forEach((item, i) => {
    const select = () => {
      if (bounds) selectPosition(i === stages.length - 1 ? 1 : (bounds[i] + (bounds[i-1] || 0)) / 2);
    };
    item.addEventListener("focus", select);
    const hover = event => {
      if (progress === 1 && event.pointerType === "mouse" && !journey.contains(document.activeElement)) select();
    };
    item.addEventListener("pointerenter", hover);
    steps[i].addEventListener("pointerenter", event => {
      if (!item.offsetWidth) hover(event);
    });
  });
  journey.addEventListener("focusout", (event) => {
    if (!journey.contains(event.relatedTarget)) selectPosition(1);
  });

  function animateWave() {
    const duration = stages[0].offsetWidth ? 2600 : 3500;
    let start;
    function appear(now) {
      if (start === undefined) start = now;
      const t = Math.min(1, (now - start) / duration);
      const x = t - .035 * Math.sin(2 * Math.PI * t);
      draw(x, x);
      animation = t < 1 ? requestAnimationFrame(appear) : 0;
    }
    animation = requestAnimationFrame(appear);
  }

  function setupWave() {
    resizeWave();
    if ("ResizeObserver" in window) new ResizeObserver(resizeWave).observe(canvas);
    else window.addEventListener("resize", resizeWave);
    if (!("IntersectionObserver" in window)) return;
    let entered = false;
    const intro = new IntersectionObserver(entries => {
      for (const {target, isIntersecting, intersectionRatio} of entries) {
        if (reduced.matches) continue;
        if (target === connections) {
          if (intersectionRatio >= .25) {
            connections.classList.add("flowing");
            intro.unobserve(target);
          }
        } else if (!isIntersecting) {
          // The mobile list continues below the plot. Never erase its connections.
          entered = false;
          if (animation) selectPosition(1);
        } else if (intersectionRatio >= .45 && !entered && bounds && !journey.contains(document.activeElement)) {
          entered = true;
          animateWave();
        }
      }
    }, { threshold: [0, .25, .45] });
    intro.observe(connections);
    intro.observe(canvas);
    reduced.addEventListener("change", () => {
      if (reduced.matches) selectPosition(1);
    });
  }

  // WebKit can execute this deferred script before the colour variables are available.
  if (document.readyState === "complete" || getComputedStyle(root).getPropertyValue("--ink").trim()) setupWave();
  else window.addEventListener("load", setupWave, { once: true });
})();
