function initHeroFilm() {
  const film = document.querySelector(".hero-film");
  const video = film.querySelector("video");
  const toggle = film.querySelector(".film-toggle");
  if (!video.canPlayType("video/mp4")) return;

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const connection = navigator.connection;
  let manualPlayback = null;
  let inView = !("IntersectionObserver" in window);

  function updateControl() {
    const label = video.paused ? "映像を再生" : "映像を一時停止";
    toggle.setAttribute("aria-label", label);
    toggle.title = label;
    toggle.classList.toggle("is-playing", !video.paused);
  }

  function showPoster() {
    video.classList.remove("has-frame");
    toggle.hidden = true;
  }

  function syncPlayback() {
    if (video.error || toggle.hidden) return;
    const wantsPlayback = manualPlayback ?? (!reducedMotion.matches && !connection?.saveData);
    if (!inView || document.hidden || !wantsPlayback) {
      video.pause();
      return;
    }
    if (!video.paused) return;
    if (!video.hasAttribute("src")) {
      const compact = window.matchMedia("(max-width: 650px)").matches;
      video.src = compact ? video.dataset.small : video.dataset.wide;
    }
    video.play().catch((error) => {
      if (error.name === "NotAllowedError") {
        manualPlayback = false;
        updateControl();
      } else if (error.name === "NotSupportedError") {
        showPoster();
      }
    });
  }

  video.muted = true;
  video.addEventListener("playing", () => video.classList.add("has-frame"));
  video.addEventListener("play", updateControl);
  video.addEventListener("pause", updateControl);
  video.addEventListener("error", showPoster);
  toggle.addEventListener("click", () => {
    manualPlayback = video.paused;
    syncPlayback();
  });
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches && manualPlayback === true) manualPlayback = null;
    syncPlayback();
  });
  connection?.addEventListener("change", syncPlayback);
  document.addEventListener("visibilitychange", syncPlayback);

  toggle.hidden = false;
  updateControl();
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncPlayback();
    });
    observer.observe(film);
  } else {
    syncPlayback();
  }
}

initHeroFilm();
