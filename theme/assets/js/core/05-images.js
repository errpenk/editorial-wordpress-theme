const luxAfterWelcomePhoto = (start) => {
  const dialog = luxFirstVisitDialog("body.lux-home-page");
  if (dialog?.dataset?.atTop !== undefined || dialog?.id === "purchase") {
    const phone = matchMedia("(max-width: 720px)");
    if (phone.matches) {
      const resume = (event) => {
        dialog.removeEventListener("close", resume);
        phone.removeEventListener("change", resume);
        if (event.type === "close") luxAfterWelcomePhoto(start);
        else start();
      };
      dialog.addEventListener("close", resume);
      phone.addEventListener("change", resume);
      return;
    }
  }
  const photo = dialog?.querySelector(".lux-welcome-card > img");
  if (!photo || photo.complete) return start();
  const resume = () => {
    photo.removeEventListener("load", resume);
    photo.removeEventListener("error", resume);
    dialog.removeEventListener("close", resume);
    start();
  };
  photo.addEventListener("load", resume);
  photo.addEventListener("error", resume);
  dialog.addEventListener("close", resume);
};

const luxLazyBackgrounds = document.querySelectorAll("[data-lux-bg], [data-lux-home-bg]");
const luxBackgroundSource = (element, key) => {
  const mobile = (matchMedia('(max-width: 767px)').matches || luxSaveData) && element.dataset[`${key}Mobile`];
  if (mobile) return mobile;
  const candidates = (element.dataset[`${key}Srcset`] || '').split(',').map(candidate => {
    const match = candidate.trim().match(/^(\S+)\s+(\d+)w$/);
    return match ? {url:match[1], width:Number(match[2])} : null;
  }).filter(Boolean).sort((a,b) => a.width-b.width);
  const rect = element.getBoundingClientRect();
  const width = Math.max(rect.width, rect.height * (Number(element.dataset[`${key}Ratio`]) || 0)) * (window.devicePixelRatio || 1);
  return candidates.find(candidate => candidate.width >= width)?.url || candidates.at(-1)?.url || element.dataset[key];
};
const loadLuxBackground = (element) => {
  if (element.dataset.luxHomeBg) {
    const source = luxBackgroundSource(element, 'luxHomeBg');
    element.style.setProperty("--lux-home-bg", `url("${new URL(source, document.baseURI).href}")`);
    delete element.dataset.luxHomeBg;
    return;
  }
  const source = luxBackgroundSource(element, 'luxBg');
  element.style.backgroundImage = `url("${source}")`;
  delete element.dataset.luxBg;
};

// Give phones a longer lead below the fold without warming extra carousel slides.
const luxPhoneLookahead = matchMedia("(max-width: 767px)").matches && !luxSaveData;
const backgroundObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
    entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
      loadLuxBackground(target);
      observer.unobserve(target);
    });
  }, { rootMargin: luxPhoneLookahead ? "1100px 500px 2400px" : "400px" }) : null;
const observeLuxBackground = element => {
  if (element.matches(".cooperation-banner")) return loadLuxBackground(element);
  return backgroundObserver ? backgroundObserver.observe(element) : loadLuxBackground(element);
};
luxAfterWelcomePhoto(() => luxLazyBackgrounds.forEach(observeLuxBackground));
new MutationObserver(records => records.forEach(({addedNodes, removedNodes}) => {
    addedNodes.forEach(node => {
      if (!(node instanceof Element)) return;
      if (node.matches('[data-lux-bg], [data-lux-home-bg]')) observeLuxBackground(node);
      node.querySelectorAll('[data-lux-bg], [data-lux-home-bg]').forEach(observeLuxBackground);
    });
    removedNodes.forEach(node => {
      if (!(node instanceof Element)) return;
      [node, ...node.querySelectorAll('[data-lux-bg], [data-lux-home-bg]')].forEach(element => backgroundObserver?.unobserve(element));
    });
  })).observe(document.body, {childList:true, subtree:true});

if (luxIsMobile) {
  document.querySelectorAll("img[data-lux-mobile-src]").forEach((image) => {
    if (image.dataset.luxSrc) image.dataset.luxSrc = image.dataset.luxMobileSrc;
    else if (!image.srcset && !image.closest("picture")) image.src = image.dataset.luxMobileSrc;
    delete image.dataset.luxMobileSrc;
  });
}
const luxLazyImages = document.querySelectorAll("img[data-lux-src]");
const loadLuxImage = (image) => {
  image.loading = "eager";
  image.src = image.dataset.luxSrc;
  delete image.dataset.luxSrc;
};
if ("IntersectionObserver" in window) {
  const imageObserver = new IntersectionObserver((entries, observer) => {
    entries.filter(({ isIntersecting }) => isIntersecting).forEach(({ target }) => {
      loadLuxImage(target);
      observer.unobserve(target);
    });
  }, { rootMargin: luxPhoneLookahead ? "600px 0px 2400px" : luxIsMobile ? "600px 0px" : "1200px 0px" });
  luxAfterWelcomePhoto(() => luxLazyImages.forEach((image) => imageObserver.observe(image)));
} else {
  luxLazyImages.forEach(loadLuxImage);
}

// Prioritize the first reader images without delaying text.
window.luxPrioritizeReaderImages = (article, selector) => {
  if (!article || luxSaveData) return;
  const desktop = matchMedia("(min-width: 1024px)").matches;
  if (!desktop && !article.matches(".lux-academy-reader")) return;
  const lead = Array.from(article.querySelectorAll(selector)).slice(0, 2);
  // On narrow layouts further reading is several screens below the lead.
  const related = desktop ? Array.from(article.querySelectorAll(".lux-reader-related-media img")).slice(0, 3) : [];
  const images = [...lead, ...related].filter(image => !image.complete);
  if (!images.length) return;
  images.forEach(image => { image.fetchPriority = "high"; });
};

// Start native lazy images before they enter the viewport so fast scrolling never outruns the network.
const luxNativeLazyImages = 'img[loading="lazy"]:not([data-lux-src])';
if ("IntersectionObserver" in window) {
  const sizeImage = image => {
    if (!image.srcset) return;
    // Entrance animations change the painted width, not the image's layout slot.
    let width = image.clientWidth || Math.ceil(image.getBoundingClientRect().width);
    // Wide event posters fill the portrait card by height before cropping.
    if (width && !luxSaveData && image.closest?.(".lux-home-exhibition-card")) {
      const w = Number(image.getAttribute("width")), h = Number(image.getAttribute("height"));
      if (w > 0 && h > 0) width = Math.max(width, Math.ceil(image.clientHeight * w / h));
    }
    // A 301px card should not jump from a 300px WP thumbnail to 768px.
    // The browser still multiplies the slot by the display density.
    if (width > 300 && width <= 308 && image.closest?.(".lux-reader-related-media")) width = 300;
    const sizes = `${image.loading === "lazy" ? "auto, " : ""}${width}px`;
    if (width > 0 && image.sizes !== sizes) image.sizes = sizes;
  };
  const imageSizes = "ResizeObserver" in window ? new ResizeObserver(entries => entries.forEach(({target}) => sizeImage(target))) : null;
  const loadImage = image => {
    sizeImage(image);
    if (image.sizes?.startsWith("auto,")) image.sizes = image.sizes.replace(/^auto,\s*/, "");
    image.loading = "eager";
  };
  const loadNearbyImages = (entries, observer) => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting || target.isConnected === false) continue;
      loadImage(target);
      observer.unobserve(target);
    }
  };
  const nativeImageObserver = new IntersectionObserver(loadNearbyImages, {
    rootMargin: luxPhoneLookahead ? "1000px 0px 2400px" : luxSaveData ? "300px 0px" : "1000px 0px 1800px"
  });
  // The viewport's margin is clipped at the reader's scroll boundary.
  // Observe from inside the panel and keep the horizontal carousel clipped.
  const readerObservers = new WeakMap();
  const imageObservers = new WeakMap();
  const observeImages = root => {
    const images = [...root.querySelectorAll(luxNativeLazyImages)];
    if (root.matches?.(luxNativeLazyImages)) images.push(root);
    images.forEach(image => {
      if (image.srcset) imageSizes?.observe(image);
      // A viewport observer cannot look past the dialog's scroll clip.
      // On phones only extend the article reader, leaving galleries untouched.
      const phoneArticle = luxPhoneLookahead && image.closest(".lux-academy-reader");
      const panel = !luxSaveData && (!luxPhoneLookahead || phoneArticle) && image.closest(".lux-reader-body");
      if (panel && !phoneArticle && image.closest(".lux-reader-related-media")) {
        // Prioritize visible recommendations inside the reader.
        image.fetchPriority = "high";
        loadImage(image);
        return;
      }
      if (panel && image.closest(".lux-product-thumbs, .lux-reader-hero")) image.fetchPriority = "high";
      if (panel && !readerObservers.has(panel)) {
        const rootMargin = phoneArticle ? "400px 0px 1200px" : "700px 0px 1900px";
        readerObservers.set(panel, new IntersectionObserver(loadNearbyImages, {root: panel, rootMargin}));
      }
      const observer = panel ? readerObservers.get(panel) : nativeImageObserver;
      imageObservers.set(image, observer);
      observer.observe(image);
    });
  };
  const startLookahead = () => luxAfterWelcomePhoto(() => observeImages(document));
  if (window.luxAfterProductHero) window.luxAfterProductHero(startLookahead);
  else startLookahead();
  new MutationObserver(records => records.forEach(({addedNodes, removedNodes}) => {
    addedNodes.forEach(node => { if (node instanceof Element) observeImages(node); });
    removedNodes.forEach(node => {
      if (!(node instanceof Element)) return;
      [node, ...node.querySelectorAll('img')].forEach(image => {
        imageObservers.get(image)?.unobserve(image);
        imageObservers.delete(image);
        imageSizes?.unobserve(image);
      });
    });
  })).observe(document.body, {childList:true, subtree:true});
}
