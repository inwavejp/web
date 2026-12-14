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
        return;
      }
      pin = header.offsetHeight + Math.floor(space / 2);
      section.style.setProperty("--pin", pin + "px");
      step = (section.offsetHeight - frame.offsetHeight) / changes;
      update();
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
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const connections = document.querySelector(".connections");
  let cursor = 1;
  let width, height, lineColors, bounds;
  let animation;

  if (!ctx) return;
  journey.classList.add("ready");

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

  function draw(position, reveal = 1) {
    cursor = Math.min(1, Math.max(0, position));
    const stage = bounds.findIndex(end => cursor <= end);
    const step = stages[stage];
    const marker = 4 + cursor * (width - 8);
    const peak = height - 63;
    const base = height - 1;
    const ink = getComputedStyle(root).getPropertyValue("--ink");
    const count = Math.round(width / 11);
    ctx.clearRect(0, 0, width, height);
    const top = x => base - peak * waveHeight(x) * Math.min(1, Math.max(.06, (reveal - x) * 4 + 1));
    ctx.strokeStyle = lineColors;
    ctx.lineWidth = 1.35;
    for (let i = 0; i <= count; i++) {
      const x = i / count;
      const bar = 4 + x * (width - 8);
      if (Math.abs(marker - bar) < 2) continue;
      ctx.globalAlpha = x > cursor ? .2 : .82;
      ctx.beginPath();
      ctx.moveTo(bar, base);
      ctx.lineTo(bar, top(x));
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    ctx.strokeStyle = ink;
    ctx.fillStyle = ink;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(marker, base);
    ctx.lineTo(marker, top(cursor));
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(marker, top(cursor), 4, 0, 2 * Math.PI);
    ctx.fill();

    if (!step.classList.contains("selected")) {
      stages.forEach(item => item.classList.toggle("selected", step === item));
      note.querySelector("strong").textContent = "Step " + String(stage + 1).padStart(2, "0");
      note.querySelector("span").textContent = step.dataset.caption;
    }
    const offset = Math.min(Math.max(marker - note.offsetWidth / 2, 0), width - note.offsetWidth);
    note.style.left = offset + "px";
    note.style.textAlign = cursor > .88 ? "right" : cursor < .12 ? "left" : "center";
    note.style.top = Math.max(0, top(cursor) - 62) + "px";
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
    stages.forEach((item, i) => {
      const left = bounds[i - 1] || 0;
      lineColors.addColorStop((left + bounds[i]) / 2, getComputedStyle(item).getPropertyValue("--accent"));
    });
    draw(cursor);
  }

  function selectPosition(x) {
    cancelAnimationFrame(animation);
    draw(x);
  }
  function scrub(event) {
    const rect = canvas.getBoundingClientRect();
    selectPosition((event.clientX - rect.left) / rect.width);
  }
  canvas.addEventListener("pointermove", scrub);
  canvas.addEventListener("pointerdown", scrub);
  journey.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" && !journey.contains(document.activeElement)) selectPosition(1);
  });
  stages.forEach((item, i) => {
    const select = () => selectPosition(i === stages.length - 1 ? 1 : (bounds[i] + (bounds[i-1] || 0)) / 2);
    item.addEventListener("focus", select);
    // Scrolling a focused step into view can put a different link under a stationary pointer.
    item.addEventListener("pointerenter", () => {
      if (!journey.contains(document.activeElement)) select();
    });
    steps[i].addEventListener("pointerenter", () => {
      if (!item.offsetWidth) select();
    });
  });
  document.querySelector(".steps").addEventListener("pointerleave", () => {
    if (!journey.contains(document.activeElement)) selectPosition(1);
  });
  journey.addEventListener("focusout", (event) => {
    if (!journey.contains(event.relatedTarget)) selectPosition(1);
  });

  resizeWave();
  new ResizeObserver(resizeWave).observe(canvas);
  if (!reduced.matches && "IntersectionObserver" in window) {
    const intro = new IntersectionObserver(entries => {
      for (const {target, isIntersecting} of entries) {
        if (!isIntersecting || reduced.matches) continue;
        intro.unobserve(target);
        if (target === connections) connections.classList.add("flowing");
        else if (!journey.contains(document.activeElement)) animateWave();
      }
    }, { threshold: .25 });
    intro.observe(connections);
    intro.observe(canvas);

    function animateWave() {
      const start = performance.now();
      function appear(now) {
        const elapsed = Math.min(1, Math.max(0, (now - start) / 1750));
        const progress = 1 - (1 - elapsed) ** 1.7;
        draw(progress, progress);
        if (elapsed < 1) animation = requestAnimationFrame(appear);
      }
      animation = requestAnimationFrame(appear);
    }
  }
})();
