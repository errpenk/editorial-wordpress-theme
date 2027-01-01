const loadLuxVideoPoster = (video) => {
  if (!video.dataset.luxPoster) return;
  video.poster = luxBackgroundSource(video, 'luxPoster');
  delete video.dataset.luxPoster;
};
const luxProjectFilm = ".lux-home-project-banner > video";
const luxProjectVisibility = .55;
const luxPosterObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
  entries.filter(entry => entry.isIntersecting).forEach(({target}) => {
    loadLuxVideoPoster(target);
    if (target.matches(luxProjectFilm)) {
      // Warm only the matching file on approach. Playback still waits for visibility.
      if (!luxSaveData && target.offsetHeight && target.offsetWidth) {
        target.preload = 'auto';
        loadLuxVideo(target);
      }
    } else if (!target.getAttribute('poster') && (!luxIsMobile || !luxNearbyImagePending())) {
      target.preload = 'metadata';
      loadLuxVideo(target);
    }
    observer.unobserve(target);
  });
}, {rootMargin:"800px 0px"}) : null;

const prepareLuxVideo = (video) => {
  video.controls = false;
  video.removeAttribute("controls");
  // Scripted playback avoids iOS adding a low-power autoplay control over decorative videos.
  video.dataset.luxAutoplay = "";
  video.autoplay = false;
  video.removeAttribute("autoplay");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.setAttribute("x-webkit-airplay", "deny");
  video.setAttribute("controlslist", "nodownload nofullscreen noremoteplayback");
};
const startLuxVideo = (video) => {
  if (!video.isConnected || video.dataset.userPaused || video.dataset.luxVideoVisible !== "true") return;
  prepareLuxVideo(video);
  if (video.dataset.luxPlayPending) return;
  video.dataset.luxPlayPending = "true";
  Promise.resolve(video.play()).then(() => {
    delete video.dataset.luxPlayPending;
    delete video.dataset.luxPlayBlocked;
  }).catch(() => {
    delete video.dataset.luxPlayPending;
    video.dataset.luxPlayBlocked = "true";
  });
};
const luxVideoObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting, intersectionRatio, boundingClientRect }) => {
    if (isIntersecting) {
      if (target.dataset.luxVideoVisible) return;
      // A sliver of the campaign can sit below the hero on first paint.
      // Zero-area intersections also report a ratio of one in some layouts.
      if (target.matches(luxProjectFilm) && !(intersectionRatio >= luxProjectVisibility &&
          boundingClientRect.width && boundingClientRect.height)) return;
      target.dataset.luxVideoVisible = "true";
      loadLuxVideoPoster(target);
      loadLuxVideo(target);
      target.preload = "auto";
      startLuxVideo(target);
    } else if (target.dataset.luxVideoVisible) {
      delete target.dataset.luxVideoVisible;
      target.pause();
    }
  }), { threshold: [.01, luxProjectVisibility] })
  : null;
const loadLuxVideo = (video) => {
  const sources = [...video.querySelectorAll("source[data-src]")];
  const hero = video.matches(".lux-hero-video");
  const variants = hero || video.matches(luxProjectFilm) || video.matches("video.lux-about-program-media");
  if (variants && !video.dataset.src && sources.length > 1 && sources.some(source => source.media)) {
    const selected = sources.find(source => !source.media || matchMedia(source.media).matches);
    if (!selected) return;
    // Only the hero uses a second file on codec failure. Other responsive
    // films keep the poster so a phone never downloads the desktop file.
    const fallback = sources.find(source => !source.media)?.dataset.src;
    if (hero && selected.media && fallback && fallback !== selected.dataset.src) {
      video.addEventListener("error", () => {
        if (!video.isConnected || video.error?.code !== 4) return;
        video.src = fallback;
        video.load();
      }, {once:true});
    }
    video.src = selected.dataset.src;
    sources.forEach(source => { delete source.dataset.src; });
    video.load();
    return;
  }
  let changed = false;
  [video, ...sources].forEach((source) => {
    if (!source.dataset.src) return;
    source.src = source.dataset.src;
    delete source.dataset.src;
    changed = true;
  });
  if (changed) video.load();
};
const prepareLuxProjectFilm = (video) => {
  loadLuxVideoPoster(video);
  if (!video.poster) return;
  // WebKit can clear the native poster as soon as play() starts buffering.
  // Keep the same WordPress image behind the video until a frame is painted.
  video.parentElement.style.backgroundImage = `url("${video.poster}")`;
  const reveal = () => {
    if (!video.error) video.dataset.luxFrameReady = "";
  };
  video.addEventListener("playing", () => {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else requestAnimationFrame(reveal);
  }, { once: true });
  video.addEventListener("error", () => { delete video.dataset.luxFrameReady; });
};
const initLuxVideo = (video) => {
  if (video.dataset.luxVideoReady) return;
  video.dataset.luxVideoReady = "true";
  prepareLuxVideo(video);
  // A modal first visit shows the poster behind the backdrop. Start the
  // actual hero only on dismissal. Do not warm a second, hidden video.
  const hero = video.matches(".lux-hero-video");
  const project = !hero && video.matches(luxProjectFilm);
  const welcome = (hero || project) && luxFirstVisitDialog("body");
  if (welcome) {
    welcome.addEventListener("close", () => {
      if (!video.isConnected) return;
      delete video.dataset.luxVideoReady;
      initLuxVideo(video);
    }, {once:true});
    return;
  }
  if (project) prepareLuxProjectFilm(video);
  if (luxPosterObserver) luxPosterObserver.observe(video);
  else loadLuxVideoPoster(video);
  if (project && !luxVideoObserver) return; // Static poster without viewport detection.
  video.addEventListener("loadeddata", () => startLuxVideo(video), { once: true });
  video.addEventListener("canplay", () => startLuxVideo(video), { once: true });
  if (hero) {
    const startHero = () => {
      prepareLuxVideo(video);
      video.dataset.luxVideoVisible = "true";
      loadLuxVideo(video);
      video.preload = "auto";
      startLuxVideo(video);
    };
    if (luxIsMobile || document.readyState === "complete") startHero();
    else addEventListener("load", startHero, { once: true });
  } else if (!luxVideoObserver) {
    video.dataset.luxVideoVisible = "true";
    loadLuxVideo(video);
    video.preload = "auto";
    startLuxVideo(video);
  } else {
    luxVideoObserver.observe(video);
  }
};
const luxAutoplaySelector = "video[autoplay], video[data-lux-autoplay]";
document.querySelectorAll(luxAutoplaySelector).forEach(initLuxVideo);
addEventListener("pageshow", () => document.querySelectorAll(`${luxAutoplaySelector}[data-lux-video-visible]`).forEach(startLuxVideo));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.querySelectorAll(`${luxAutoplaySelector}[data-lux-video-visible]`).forEach(startLuxVideo);
});
new MutationObserver((records) => records.forEach(({ addedNodes, removedNodes }) => {
  addedNodes.forEach((node) => {
    if (!(node instanceof Element)) return;
    if (node.matches(luxAutoplaySelector)) initLuxVideo(node);
    node.querySelectorAll?.(luxAutoplaySelector).forEach(initLuxVideo);
  });
  removedNodes.forEach(node => {
    if (!(node instanceof Element)) return;
    [node, ...node.querySelectorAll(luxAutoplaySelector)].forEach(video => { luxPosterObserver?.unobserve(video); luxVideoObserver?.unobserve(video); });
  });
})).observe(document.body, { childList: true, subtree: true });
addEventListener("pointerdown", () => {
  document.querySelectorAll(`${luxAutoplaySelector}[data-lux-play-blocked]`).forEach(startLuxVideo);
}, { passive: true });

document.querySelectorAll(".lux-home-market-system").forEach((section) => {
  if (!("IntersectionObserver" in window)) {
    section.classList.add("is-media-ready");
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    section.classList.add("is-media-ready");
    observer.disconnect();
  }, { rootMargin: "400px" });
  observer.observe(section);
});
