(() => {
  const menu = document.querySelector(".site-menu");
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menu.open = false;
  });
  function dismissOutside(event) {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  }
  document.addEventListener("pointerdown", dismissOutside);
  document.addEventListener("focusin", dismissOutside);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus({ preventScroll: true });
    }
  });

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const illustrations = document.querySelectorAll(".example, .mini, .case-view");

  // Keep the resting artwork in the markup. Animations only run during a visit to a scene.
  function prepareIllustration(scene) {
    const effects = [];
    const ease = "cubic-bezier(.2,.74,.2,1)";
    function track(motion) {
      if (!scene.classList.contains("ready")) motion.pause();
      effects.push(motion);
    }
    function play(selector, keyframes, delay, duration, stagger = 0, easing = ease) {
      scene.querySelectorAll(selector).forEach((node, i) => {
        track(node.animate(keyframes, {
          delay: delay + i * stagger, duration, easing, fill: "backwards"
        }));
      });
    }
    const rise = [{ opacity: 0, translate: "0 12px" }, { opacity: 1, translate: "0 0" }];
    const reveal = { clipPath: ["inset(0 100% 0 0)", "inset(0 0 0 0)"] };

    if (scene.classList.contains("case-view")) {
      play(".case-row span", rise, 360, 450, 370);
      return effects;
    }

    if (scene.classList.contains("mini")) {
      // Keep the three panels on the same beat, including the hold and soft reset.
      const holdUntil = 2000 + 3000;
      const cycle = holdUntil + 320;
      function loop(selector, frames, delay, duration, stagger = 0) {
        scene.querySelectorAll(selector).forEach((node, i) => {
          const start = delay + i * stagger;
          const action = frames.map((frame, j) => ({
            ...frame, offset: (start + duration * j / (frames.length - 1)) / cycle, easing: ease
          }));
          track(node.animate([
            frames[0], ...action,
            { ...frames[frames.length - 1], offset: holdUntil / cycle, easing: "ease-in-out" },
            frames[0]
          ], { duration: cycle, iterations: Infinity }));
        });
      }
      loop(".pointer", [
        { translate: "75% 115%", scale: 1 }, { translate: "0 0", scale: .82 }, { translate: "0 0", scale: 1 }
      ], 140, 680);
      loop(".client-field span", [{ opacity: .25 }, { opacity: 1 }], 470, 270);
      loop(".autofill", rise, 780, 420, 230);
      loop(".enabled", [{ backgroundColor: "#e1e4eb" }, { backgroundColor: "#3458dc" }], 390, 420, 480);
      loop(".enabled i", [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }], 390, 420, 480);
      loop(".request", rise, 300, 480);
      loop(".report", rise, 880, 490);
      loop(".report i", [{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], 1110, 600, 105);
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
      case "billing": {
        play(".paperwork .sample:last-child", { translate: ["-18% -12%", "0 0"] }, 150, 630);
        // Reveal whole characters so the caret follows the actual width of each comma and digit.
        const digits = scene.querySelector(".digits");
        if (!digits.childElementCount) {
          digits.replaceChildren(...Array.from(digits.textContent, char => {
            const span = document.createElement("span");
            span.textContent = char;
            return span;
          }));
        }
        const interval = 840 / digits.childElementCount;
        play(".digits span", { fontSize: ["0px", "1em"] }, 340, interval, interval, "steps(1)");
        play(".invoice strong", reveal, 970, 510);
        play(".copied", rise, 1320, 500);
        play(".copied .icon", { scale: [.6, 1.22, 1] }, 1470, 450);
        break;
      }
      case "knowledge":
        play(".folders span", { opacity: [.18, 1], translate: ["-12px 0", "0 0"] }, 100, 440, 190);
        play(".answer > span", rise, 720, 460);
        play(".answer div .icon", { rotate: ["-90deg", "0deg"], scale: [.3, 1.2, 1] }, 1090, 580);
        play(".answer div span", reveal, 1190, 640, 0, "steps(8)");
        play(".answer small", rise, 1780, 460);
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
    observer.observe(document.querySelector(".connections"));
    reduced.addEventListener("change", syncIllustrations);
  }

  // The page itself drives the comparison. Never capture wheel, touch or keyboard input.
  function setupProposals() {
    const section = document.getElementById("solutions");
    const frame = section.querySelector(".solutions-frame");
    const proposals = [...frame.querySelectorAll(".proposal")];
    if (proposals.length < 2 || !CSS.supports("height", "1svh")) return;
    const segments = proposals.map(proposal => proposal.querySelector("h3"));
    const header = document.querySelector(".site-header");
    section.style.setProperty("--count", proposals.length);
    let pin, step, active, lastPosition;
    let pending = false;

    function update() {
      pending = false;
      if (!step) return;
      // Zero is where the frame pins. Give the first and last items a full interval too.
      const progress = (pin - section.getBoundingClientRect().top) / step;
      const position = Math.max(0, Math.min(proposals.length, progress));
      if (position === lastPosition) return;
      lastPosition = position;
      const current = Math.min(proposals.length - 1, Math.floor(position));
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
      if (reduced.matches) {
        step = 0;
        section.classList.remove("is-story");
        return;
      }
      section.classList.add("is-story");
      // The spacer reserves 100svh per item. Unlike innerHeight, it stays fixed
      // when the mobile browser controls slide in and out.
      const frameHeight = frame.getBoundingClientRect().height;
      const travel = section.getBoundingClientRect().height - frameHeight;
      step = travel / proposals.length;
      const space = step - header.offsetHeight - frameHeight;
      // On short screens or with large text, keep all content reachable in normal flow.
      if (space < 16) {
        section.classList.remove("is-story");
        step = 0;
        syncIllustrations();
        return;
      }
      pin = header.offsetHeight + Math.floor(space / 2);
      section.style.setProperty("--pin", pin + "px");
      update();
      syncIllustrations();
    }

    layout();
    document.fonts.ready.then(layout);
    reduced.addEventListener("change", layout);
    window.addEventListener("resize", layout);
    window.addEventListener("pageshow", layout);
    window.addEventListener("scroll", () => {
      if (!step || pending) return;
      pending = true;
      requestAnimationFrame(update);
    }, { passive: true });
  }
  setupProposals();

  function setupProcess() {
    if (!("IntersectionObserver" in window)) return;
    const list = document.querySelector("#process .steps");
    const steps = [...list.children];
    const segmentMs = 500;
    const startDelayMs = 150;
    let frame;

    function draw(position) {
      list.classList.toggle("complete", position >= steps.length);
      steps.forEach((step, i) => {
        step.classList.toggle("reached", position >= i);
        step.style.setProperty("--segment", Math.max(0, Math.min(1, position - i)) * 100 + "%");
      });
    }

    // Play once per visit. Only elapsed time controls the line and the dots.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) {
          cancelAnimationFrame(frame);
          draw(-1);
          continue;
        }
        // Start the clock on the first rendered frame, even after a slow page load.
        let start;
        function advance(now) {
          start ??= now + startDelayMs;
          const position = (now - start) / segmentMs;
          if (position >= 0) draw(position);
          if (position < steps.length) frame = requestAnimationFrame(advance);
        }
        frame = requestAnimationFrame(advance);
      }
    });

    function syncMotion() {
      observer.disconnect();
      cancelAnimationFrame(frame);
      list.classList.toggle("tracking", !reduced.matches);
      if (reduced.matches) return;
      draw(-1);
      observer.observe(list);
    }
    reduced.addEventListener("change", syncMotion);
    syncMotion();
  }
  setupProcess();
})();
