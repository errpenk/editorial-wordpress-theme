// A product without a gallery still needs its purchase, share and support controls.
function luxProductInfo(hero, lang) {
  luxProductHeader();
  // Limit sticky positioning to the gallery row.
  const column = document.createElement("div");
  column.className = "lux-product-info-column";
  hero.append(column);
  const summary = document.createElement("div");
  summary.className = "lux-product-info";
  summary.append(...hero.querySelectorAll(":scope > .lux-product-summary"));
  column.append(summary);
  if (hero.closest("[data-product-page-reader]")) luxProductPurchasePanel(summary, lang);
  return summary;
}

// The standalone page uses the original WordPress cover, followed by every
// gallery image in source order. The collection film stays in slot two.
function luxProductStack(gallery, main, thumbs, filmThumb, clip, lightbox, lang) {
  const summary = luxProductInfo(gallery.parentElement, lang);
  // Reserve extra space only when a translated title or format note wraps.
  // Read the panel, not the gallery whose height we change.
  const primary = summary.querySelector(".lux-product-purchase > :first-child");
  const mobile = matchMedia("(max-width: 1023px)");
  const sizePanel = () => {
    if (mobile.matches && primary) {
      const height = primary.getBoundingClientRect().bottom - summary.getBoundingClientRect().top;
      gallery.style.setProperty("--purchase-height", Math.max(168, Math.round(height) + 13) + "px");
    } else {
      summary.style.setProperty("--lux-info-height", summary.offsetHeight + "px");
    }
  };
  const observerInfo = new ResizeObserver(sizePanel);
  observerInfo.observe(summary);
  if (primary) observerInfo.observe(primary.parentElement);
  const handle = document.createElement("button");
  handle.type = "button";
  handle.className = "lux-product-info-handle";
  handle.setAttribute("aria-label", lang === "zh" ? "切换商品信息和图片" : "Switch between details and gallery");
  handle.addEventListener("click", () => {
    const top = parseFloat(getComputedStyle(summary).scrollMarginTop);
    const target = summary.getBoundingClientRect().top <= top + 2 ? gallery : summary;
    target.scrollIntoView({block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  });
  summary.prepend(handle);
  const stage = document.createElement("div");
  stage.className = "lux-product-stage";
  if (filmThumb) stage.dataset.collectionLabel = lang === "zh" ? "全系列视频" : "Collection film";
  const frames = document.createElement("div");
  frames.className = "lux-product-frames";
  const slides = thumbs.map((thumb, i) => {
    if (!i) return main;
    if (thumb === filmThumb) {
      const video = document.createElement("video");
      video.preload = "none";
      video.controls = video.playsInline = video.muted = true;
      video.poster = clip.cover;
      video.src = clip.collectionClip;
      video.setAttribute("aria-label", thumb.getAttribute("aria-label"));
      return video;
    }
    const photo = thumb.querySelector("img");
    const button = main.cloneNode(false);
    button.setAttribute("aria-label", thumb.getAttribute("aria-label"));
    photo.loading = "lazy";
    photo.fetchPriority = "auto";
    photo.sizes = "(max-width: 1023px) 100vw, 50vw";
    button.append(photo);
    return button;
  });
  gallery.classList.add("lux-product-stack");
  frames.append(...slides);
  stage.append(frames);
  gallery.append(stage);
  stage.insertAdjacentHTML("beforeend", luxImageButton("expand", lang === "zh" ? "全屏查看" : "View fullscreen", "M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"));
  let index = 0;
  const model = luxProductModelButton(stage, gallery, lang, lightbox, () => index);
  stage.querySelector(".lux-product-expand").addEventListener("click", () => {
    if (model?.expand()) return;
    const slide = slides[index];
    if (slide.tagName === "VIDEO") {
      if (slide.requestFullscreen) slide.requestFullscreen().catch(() => {});
      else slide.webkitEnterFullscreen?.();
    } else slide.click();
  });
  if (slides.length === 1) return;
  gallery.style.setProperty("--dot-count", thumbs.length);
  const rail = thumbs[0].parentElement;
  const reveal = () => luxRevealProductThumb(rail, thumbs[index]);
  new ResizeObserver(reveal).observe(rail);
  const nav = luxImageNavigation(lang);
  stage.append(nav);
  const count = nav.querySelector("span");
  const mark = i => {
    if (i === index && count.textContent) return;
    if (i !== index) model?.close();
    index = i;
    count.textContent = (i + 1) + "/" + slides.length;
    thumbs.forEach((thumb, n) => {
      thumb.setAttribute("aria-current", String(n === i));
      thumb.classList.toggle("is-active", n === i);
    });
    reveal();
  };
  mark(0);
  // Intersection rectangles account for both the mobile viewport and its
  // inner scroll area. Keep the current dot in sync without a scroll handler.
  const visible = new Map();
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      visible.set(entry.target, entry.intersectionRatio);
      if (!entry.isIntersecting && entry.target.tagName === "VIDEO") entry.target.pause();
    }
    if (lightbox.open) return;
    const best = Math.max(...visible.values());
    if (best > 0) mark(slides.findIndex(slide => visible.get(slide) === best));
  }, { threshold: Array.from({length: 21}, (_, n) => n / 20) });
  const select = i => {
    mark((i + slides.length) % slides.length);
    const slide = slides[index];
    if (lightbox.open) {
      const photo = slide.querySelector("img");
      const enlarged = lightbox.querySelector("img");
      const film = lightbox.querySelector("video");
      film.pause();
      film.hidden = !!photo;
      enlarged.hidden = !photo;
      if (photo) {
        enlarged.src = photo.src;
        enlarged.alt = photo.alt;
      } else {
        film.src = slide.src;
        film.poster = slide.poster;
        film.setAttribute("aria-label", slide.getAttribute("aria-label"));
        film.play().catch(() => {});
      }
      return;
    }
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth";
    if (frames.scrollHeight > frames.clientHeight + 1) frames.scrollTo({top: slide.offsetTop, behavior});
    else {
      const offset = slide.getBoundingClientRect().top;
      const bar = offset <= 0 || !index ? parseFloat(getComputedStyle(slide).scrollMarginTop) : 0;
      window.scrollBy({top: offset - bar, behavior});
    }
    if (slide.tagName === "VIDEO") slide.play().catch(() => {});
  };
  const move = step => select(index + step);
  const key = event => {
    if (event.target.tagName === "VIDEO" || event.altKey || event.ctrlKey || event.metaKey) return;
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    move(event.key === "ArrowLeft" ? -1 : 1);
    if (thumbs.includes(event.target)) thumbs[index].focus({preventScroll: true});
  };
  const {onStart, onEnd} = luxImageSwipe(move);
  const bind = (node, signal) => {
    node.addEventListener("keydown", key, {signal});
    node.addEventListener("touchstart", onStart, {signal, passive: true});
    node.addEventListener("touchend", onEnd, {signal, passive: false});
  };
  bind(gallery);
  nav.querySelector(".lux-product-prev").addEventListener("click", () => move(-1));
  nav.querySelector(".lux-product-next").addEventListener("click", () => move(1));
  slides.forEach((slide, i) => {
    observer.observe(slide);
    thumbs[i].addEventListener("click", () => select(i));
    if (slide.tagName === "VIDEO") return;
    slide.addEventListener("click", () => {
      mark(i);
      lightbox.classList.add("is-gallery");
      lightbox.append(nav);
      const session = new AbortController();
      bind(lightbox, session.signal);
      lightbox.addEventListener("close", () => {
        session.abort();
        lightbox.classList.remove("is-gallery");
        stage.append(nav);
        if (index !== i) select(index);
      }, {once: true});
    });
  });
}

function luxProductGalleryControls(gallery, lightbox, lang) {
  const thumbs = [...gallery.querySelectorAll("[data-product-gallery]")];
  const main = gallery.querySelector(".lux-product-image");
  if (!thumbs.length || !main || gallery.querySelector(".lux-product-stage")) return;
  const clip = gallery.querySelector("[data-collection-clip]")?.dataset;
  let filmThumb;
  if (clip?.collectionClip) {
    filmThumb = document.createElement("button");
    filmThumb.type = "button";
    filmThumb.className = "lux-product-thumb lux-film-thumb";
    filmThumb.setAttribute("aria-label", lang === "zh" ? "播放系列视频" : "Play collection film");
    const cover = new Image();
    cover.src = clip.cover;
    cover.alt = "";
    filmThumb.append(cover);
    thumbs[0].after(filmThumb);
    thumbs.splice(1, 0, filmThumb);
    thumbs.forEach((thumb, i) => { thumb.dataset.productGallery = String(i); });
  }
  luxProductStack(gallery, main, thumbs, filmThumb, clip, lightbox, lang);
}

// Scroll only the thumbnail rail, never the reader behind the preview.
function luxRevealProductThumb(rail, thumb) {
  if (rail.scrollHeight <= rail.clientHeight) return;
  const box = rail.getBoundingClientRect();
  const item = thumb.getBoundingClientRect();
  rail.scrollTop += Math.min(0, item.top - box.top) || Math.max(0, item.bottom - box.bottom);
}
