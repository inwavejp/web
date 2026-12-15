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

    if (scene.classList.contains("case-view")) {
      play(".case-row span", rise, 360, 450, 370);
      return effects;
    }

    if (scene.classList.contains("mini")) {
      play(".pointer", { translate: ["75% 115%", "0 0", "0 0"], scale: [1, .82, 1] }, 140, 680);
      play(".client-field span", { opacity: [.25, 1] }, 470, 270);
      play(".autofill", rise, 780, 420, 230);
      play(".enabled", { backgroundColor: ["#e1e4eb", "#3458dc"] }, 390, 420, 480);
      play(".enabled i", { transform: ["translateX(0)", "translateX(100%)"] }, 390, 420, 480);
      play(".request", rise, 300, 480);
      play(".report", rise, 880, 490);
      play(".report i", { transform: ["scaleX(0)", "scaleX(1)"] }, 1110, 600, 105);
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
    const list = document.querySelector("#process .steps");
    const steps = [...list.children];
    const last = steps.length - 1;
    const header = document.querySelector(".site-header");
    let position = 0;
    let frame = 0;
    let previousTime = 0;

    function requestUpdate() {
      if (!frame) frame = requestAnimationFrame(update);
    }

    function update(now) {
      frame = 0;
      if (reduced.matches) {
        list.classList.remove("tracking");
        return;
      }

      // The last vertical segment is shorter because there is no gap after step 05.
      const firstTop = steps[0].getBoundingClientRect().top;
      const lastStep = steps[last].getBoundingClientRect();
      let progress;
      if (lastStep.top > firstTop) {
        const marker = innerHeight - lastStep.height / 2;
        progress = marker < lastStep.top
          ? (marker - firstTop) / (lastStep.top - firstTop) * last
          : last + (marker - lastStep.top) / (lastStep.height / 2);
      } else {
        const available = innerHeight - header.offsetHeight;
        const start = innerHeight - available * .18;
        progress = (start - firstTop) / (available * .22) * steps.length;
      }
      const target = Math.max(0, Math.min(steps.length, progress));
      if (position === target && list.classList.contains("tracking")) {
        previousTime = 0;
        return;
      }

      // Advance one tip, allowing 220 ms per full segment on a fast flick.
      // Use elapsed time so dropped frames don't slow down the connection.
      const dt = previousTime ? now - previousTime : 16;
      const delta = target - position;
      const distance = Math.min(dt / 220, Math.abs(delta) * (1 - Math.exp(-dt / 55)));
      position += Math.sign(delta) * distance;
      if (Math.abs(target - position) < .01 || firstTop >= innerHeight || lastStep.top < 0) {
        position = target;
        previousTime = 0;
      } else {
        previousTime = now;
        requestUpdate();
      }

      list.classList.add("tracking");
      list.classList.toggle("complete", position >= steps.length);
      steps.forEach((step, i) => {
        step.classList.toggle("reached", position >= i);
        step.style.setProperty("--segment", Math.max(0, Math.min(1, position - i)) * 100 + "%");
      });
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    window.addEventListener("pageshow", requestUpdate);
    reduced.addEventListener("change", requestUpdate);
    if ("ResizeObserver" in window) new ResizeObserver(requestUpdate).observe(document.querySelector("main"));
    requestUpdate();
  }
  setupProcess();
})();
