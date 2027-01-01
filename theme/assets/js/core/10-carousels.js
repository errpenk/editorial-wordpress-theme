// Share timing and pause controls. Each carousel keeps its own visibility,
// video playback and manual navigation rules.
function luxCarouselTimer(element, advance, canPlay, onVisibility) {
  let timer;
  const stop = () => window.clearInterval(timer);
  const start = () => {
    stop();
    if (matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) return;
    if (!canPlay || canPlay()) timer = window.setInterval(advance, 4000);
  };
  element.addEventListener("mouseenter", stop);
  element.addEventListener("mouseleave", start);
  element.addEventListener("focusin", stop);
  element.addEventListener("focusout", event => {
    if (!element.contains(event.relatedTarget)) start();
  });
  document.addEventListener("visibilitychange", () => {
    onVisibility?.();
    if (document.hidden) stop();
    else start();
  });
  return {start, stop};
}

document.querySelectorAll("[data-cert-quote-carousel]").forEach((carousel) => {
  const quotes = [...carousel.querySelectorAll("[data-cert-quote]")];
  const story = carousel.closest(".lux-cert-network-story");
  story?.querySelectorAll(".lux-cert-quote-nav").forEach((nav, index) => { nav.hidden = index > 0; });
  const images = [...(story?.querySelectorAll("[data-cert-quote-image]") || [])];
  const footers = [...carousel.querySelectorAll("[data-cert-quote-footer]")];
  const status = story?.querySelector("[data-cert-quote-status]");
  const count = Math.max(quotes.length, images.length, footers.length);
  if (count < 2) return;
  let index = 0;
  const show = (next) => {
    index = (next + count) % count;
    const select = items => items.forEach((item, i) => {
      const active = i === index % items.length;
      item.hidden = !active;
      item.classList.toggle("is-active", active);
    });
    select(quotes);
    images.forEach((image, imageIndex) => image.classList.toggle("is-active", imageIndex === index));
    if (images[index]) story?.style.setProperty("--lux-cert-quote-background", `url("${images[index].currentSrc || images[index].src}")`);
    select(footers);
    if (status) status.textContent = `${index + 1} / ${count}`;
  };
  const {start} = luxCarouselTimer(carousel, () => show(index + 1));
  story?.querySelectorAll("[data-cert-quote-prev]").forEach((button) => button.addEventListener("click", () => { show(index - 1); start(); }));
  story?.querySelectorAll("[data-cert-quote-next]").forEach((button) => button.addEventListener("click", () => { show(index + 1); start(); }));
  show(0);
  start();
});

document.querySelectorAll("[data-cert-media-carousel]").forEach((carousel) => {
  const slides = [...carousel.querySelectorAll("[data-cert-media-slide]")];
  carousel.querySelectorAll(".lux-cert-media-nav").forEach((nav, index) => { nav.hidden = index > 0; });
  if (slides.length < 2) return;
  let index = 0;
  let visible = false;
  const syncVideo = () => slides.forEach((slide, slideIndex) => {
    if (!(slide instanceof HTMLVideoElement)) return;
    if (visible && !document.hidden && slideIndex === index) {
      slide.preload = "auto";
      slide.play().catch(() => {});
    } else slide.pause();
  });
  const show = (next) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === index;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    syncVideo();
  };
  const {start, stop} = luxCarouselTimer(carousel, () => show(index + 1),
    () => visible && !(slides[index] instanceof HTMLVideoElement), syncVideo);
  carousel.querySelector("[data-cert-media-prev]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    show(index - 1);
    start();
  });
  carousel.querySelector("[data-cert-media-next]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    show(index + 1);
    start();
  });
  slides.filter((slide) => slide instanceof HTMLVideoElement).forEach((video) => video.addEventListener("ended", () => {
    if (video !== slides[index]) return;
    show(index + 1);
    start();
  }));
  if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncVideo();
    if (visible) start();
    else stop();
  }, { threshold: .15 }).observe(carousel);
  else visible = true;
  show(0);
  start();
});

document.querySelectorAll("[data-count-up]").forEach((counter) => {
  const target = Number(counter.dataset.countUp) || 0;
  const suffix = counter.dataset.countSuffix || "";
  const showFinal = () => {
    counter.textContent = `${target}${suffix}`;
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showFinal();
    return;
  }
  const animate = () => {
    window.cancelAnimationFrame(frameId);
    const started = performance.now();
    const duration = 950;
    const frame = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      counter.textContent = `${Math.round(target * eased)}${suffix}`;
      if (progress < 1) frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
  };
  let frameId;
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ intersectionRatio }) => {
        if (intersectionRatio >= .35) animate();
      });
    }, { threshold: .35 });
    observer.observe(counter);
  } else {
    animate();
  }
});
