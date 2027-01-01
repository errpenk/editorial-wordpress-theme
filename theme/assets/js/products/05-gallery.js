function luxBindProductGallery(detail, body, lang) {
  const imageLightbox = document.createElement("dialog");
  imageLightbox.className = "lux-product-image-lightbox";
  imageLightbox.setAttribute("aria-label", lang === "zh" ? "产品影像放大预览" : "Enlarged product media");
  imageLightbox.innerHTML = `<button type="button" aria-label="${lang === "zh" ? "关闭放大预览" : "Close preview"}">×</button><img alt=""><video muted controls playsinline loop hidden></video>`;
  document.body.appendChild(imageLightbox);
  const image = imageLightbox.querySelector("img");
  const player = imageLightbox.querySelector("video");
  const openPreview = (button) => {
    const photo = button.querySelector("img");
    const clip = button.querySelector("video");
    image.hidden = !photo;
    player.hidden = !!photo;
    if (photo) {
      image.src = photo.src;
      image.alt = photo.alt;
    } else if (clip) {
      const source = clip.querySelector("source");
      const src = clip.currentSrc || source?.dataset.src || source?.src;
      if (!src) return;
      player.setAttribute("aria-label", clip.getAttribute("aria-label") || button.getAttribute("aria-label"));
      player.poster = clip.poster || clip.dataset.luxPoster || "";
      player.src = src;
      player.muted = true;
      player.play().catch(() => {}); // Playback controls remain available.
    } else return;
    luxShowMediaDialog(imageLightbox);
  };
  imageLightbox.addEventListener("close", () => {
    image.removeAttribute("src");
    if (player.hasAttribute("src")) {
      player.pause();
      player.removeAttribute("src");
      player.removeAttribute("poster");
      player.load();
    }
  });
  imageLightbox.querySelector("button").addEventListener("click", () => imageLightbox.close());
  imageLightbox.addEventListener("click", (event) => {
    if (event.target === imageLightbox || event.target === image) imageLightbox.close();
  });
  // The reader scrolls independently. Hidden slides cannot trigger native lazy loading.
  const warmGallery = typeof IntersectionObserver === "function" && new IntersectionObserver((entries, observer) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting || !target.isConnected) continue;
      observer.unobserve(target);
      if (!matchMedia("(min-width: 721px)").matches || navigator.connection?.saveData) continue;
      const width = target.querySelector("picture.is-active img")?.clientWidth || target.clientWidth;
      target.querySelectorAll("picture img, .lux-product-storage-thumbs img").forEach(img => {
        const slide = img.closest("picture");
        if (slide) {
          img.fetchPriority = slide.classList.contains("is-active") ? "high" : "low";
          if (img.srcset) img.sizes = `${width}px`;
        }
        img.loading = "eager";
        img.decode?.().catch(() => {});
      });
    }
  }, { root: body, rootMargin: "1100px 0px" });
  const storage = body.querySelector(".lux-product-storage-gallery");
  if (storage) {
    luxProductStorageControls(storage, lang);
    if (warmGallery && storage.classList.contains("is-caviar")) warmGallery.observe(storage);
  }
  const gallery = body.querySelector(".lux-product-gallery");
  if (gallery) luxProductGalleryControls(gallery, imageLightbox, lang);
  detail.addEventListener("click", (event) => {
    const zoomButton = event.target.closest("[data-product-image-zoom]");
    if (zoomButton) {
      openPreview(zoomButton);
      return;
    }
  });
}

function luxImageButton(name, title, path) {
  return `<button type="button" class="lux-product-${name}" aria-label="${title}">
    <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>
  </button>`;
}

function luxImageNavigation(lang) {
  const label = (zh, en) => lang === "zh" ? zh : en;
  const nav = document.createElement("div");
  nav.className = "lux-product-image-nav";
  nav.innerHTML = luxImageButton("prev", label("上一张", "Previous image"), "m15 5-7 7 7 7")
    + luxImageButton("next", label("下一张", "Next image"), "m9 5 7 7-7 7")
    + '<span role="status" aria-atomic="true"></span>';
  return nav;
}

function luxImageSwipe(move) {
  let start;
  const onStart = (event) => { start = event.touches.length === 1 ? event.touches[0] : null; };
  const onEnd = (event) => {
    if (!start || event.touches.length) { start = null; return; }
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    start = null;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.5)) {
      if (event.cancelable) event.preventDefault();
      move(dx < 0 ? 1 : -1);
    }
  };
  return { onStart, onEnd };
}

function luxProductStorageControls(gallery, lang) {
  const slides = [...gallery.querySelectorAll("[data-storage-image]")];
  const thumbs = [...gallery.querySelectorAll("[data-storage-index]")];
  if (slides.length < 2 || slides.length !== thumbs.length || gallery.querySelector(".lux-product-image-nav")) return;

  const nav = luxImageNavigation(lang);
  gallery.classList.add("has-navigation");
  gallery.querySelector(".lux-product-storage-thumbs").before(nav);
  const count = nav.querySelector("span");
  let requested = Math.max(0, slides.findIndex(slide => slide.classList.contains("is-active")));
  let request = 0;
  count.textContent = `${requested + 1}/${slides.length}`;
  const select = async index => {
    const current = ++request;
    requested = index;
    const image = slides[index].querySelector("img");
    // Leave the previous slide visible while the requested image decodes.
    if (image && !image.complete) {
      image.fetchPriority = "high";
      image.loading = "eager";
      try { await image.decode(); } catch { /* The responsive source may have changed. */ }
      if (!gallery.isConnected || current !== request) return;
    }
    slides.forEach((slide, i) => slide.classList.toggle("is-active", i === index));
    thumbs.forEach((thumb, i) => thumb.setAttribute("aria-pressed", String(i === index)));
    count.textContent = `${index + 1}/${slides.length}`;
  };
  const move = step => select((requested + step + slides.length) % slides.length);
  thumbs.forEach((thumb, i) => thumb.addEventListener("click", () => select(i)));
  nav.querySelector(".lux-product-prev").addEventListener("click", () => move(-1));
  nav.querySelector(".lux-product-next").addEventListener("click", () => move(1));
  gallery.addEventListener("keydown", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
    if (thumbs.includes(event.target)) thumbs[requested].focus({ preventScroll: true });
  });
  const { onStart, onEnd } = luxImageSwipe(move);
  gallery.addEventListener("touchstart", onStart, { passive: true });
  gallery.addEventListener("touchend", onEnd, { passive: false });
}
