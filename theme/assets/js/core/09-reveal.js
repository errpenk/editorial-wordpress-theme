const initLuxScrollReveal = (root = document) => {
  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const narrow = matchMedia("(max-width: 767px)");
  // Controls, live carousels and pinned product content own their transitions.
  // Never fade a second copy of the same pixels inside a moving container.
  const independent = [
    ".lux-home-hero-content > h1", ".lux-home-hero-actions", ".lux-home-hero > .absolute",
    ".lux-home-exhibitions", ".lux-latest-event-track", ".lux-home-testimonials-track",
    ".lux-market-slides", ".lux-market-feature", ".lux-market-pagination",
    ".lux-home-partnership-manufacturing-gallery", ".lux-home-field-controls",
    ".lux-products-main > .lux-page-intro", ".lux-catalogue-cover", ".lux-product-browser",
    ".lux-catalogue-nav", "[data-caviar-grid]", "[data-lux-caviar-controls]",
    ".lux-product-info", ".lux-product-panel .lux-product-hero", ".lux-product-wechat", ".lux-product-recent-grid",
    ".lux-section-flip", ".lux-advantage-flip", ".lux-collab-mosaic-lead",
    ".lux-page-top-hero", ".lux-gallery-hero-copy", ".lux-home-project-banner > video",
    ".lux-newsletter", ".lux-nav", ".lux-search-dialog", "#purchase-tab",
    ":is(.lux-product-faq,.tc-faq,.lux-ms-faq) details > :not(summary)",
  ].join(",");
  const panels = ".lux-reader-body, .lux-product-body, .lux-footer-modal-body.is-legal";
  const areas = `main, ${panels}, body > section, body > header:not(.lux-header)`;
  const textAreas = `${areas}, .lux-home-partnership-continuum, .lux-home-global-reach`;
  const componentUI = [
    "[hidden]", "form", "[popover]", "[role=status]", "[role=alert]", ".lux-reader-loading",
    ".leaflet-container", "[data-map]", "iframe", "img", "video",
    ".lux-header", ".lux-footer", ".lux-newsletter", ".lux-corner-action", ".lux-chat-status",
    independent, ".lux-academy-sidebar", ".lux-gallery-stage",
    ".lux-flip-orbit", ".lux-new-filmstrip", ".lux-cert-quote-slides", "[data-chef-carousel]",
    ".lux-product-gallery", ".lux-product-storage-gallery", ".lux-product-purchase",
    // Specs and overview rows must stay readable when the product markup is rebuilt.
    ".lux-product-specs", ".lux-product-summary-table",
  ].join(",");
  const protectedUI = [componentUI, "nav", "button:not([data-reader-related], [data-reader-archive-item])", "[role=button]:not(.lux-market-feature)", "[role=tablist]", "table"].join(",");
  // One observer target per card, including its captions and controls.
  const cards = [
    ".lux-home-service-card", "#selected-products > .grid > .group", ".lux-topic-preview-card",
    ".lux-home-timeline-steps article", ".lux-home-advantages-grid article",
    ".lux-academy-card", ".lux-event-card", ".lux-journal-season-card", ".lux-recipe-theme-card",
    ".lux-brand-promise-card", ".lux-footprint-card", ".lux-ms-card",
    "#core-services .lux-card-photo", "#quality-system .lux-card-photo",
    ".lux-vision-page .timeline > li", ".lux-vision-page .vision-intro-rounds figure",
  ].join(", ");
  const groups = [
    cards, ".lux-elixir-copy", ".lux-home-project-content", ".lux-home-hero-content > .lux-page-intro",
    ".lux-academy-card-copy", ".lux-new-editorial-intro > div", ".lux-about-program-lead",
    ".lux-home-partnership-manufacturing-head", ".lux-importer-invite-head",
    "dl > div", ".lux-recipe-details > div", ".lux-reader-table-wrap",
    ".lux-reader-meta-grid", ".lux-event-card-copy", ".lux-recipe-library-copy",
    ".lux-home-why-metrics > div", ".lux-reader-archive-copy",
    ".lux-home-partnership-process li", ".lux-vision-page .tc-faq > details", ".lux-vision-page .principle-grid > div",
    ".lux-event-reader-index [data-event-open] > span", ".lux-brand-news-event-link > span:not([aria-hidden])",
  ].join(", ");
  const textSelector = [
    "h1", "h2", "h3", "h4", "h5", "h6", "p", "blockquote", "li", "dt", "dd", "figcaption", "address", "pre",
    ".lux-reader-aside > span", ".lux-event-reader-lead > span", ".lux-event-reader-copy > aside",
    ".lux-product-summary > span", ".lux-product-price", ".lux-product-registration-line",
    ".lux-brand-news-source", ".lux-cert-partnership-notes article > strong", "[data-caviar-item] h2 + span",
    "[data-reader-related] > strong", "[data-reader-related] > span:not(.lux-reader-related-media)",
    ".lux-new-copy > span", ".lux-new-about-copy > span", ".lux-ms-card-label", ".lux-catalogue-pages",
    ".lux-cert-partnership-notes article > span", ".lux-home-testimonial-role", ".lux-legal-paragraph",
  ].join(", ");
  const previousHeight = new WeakMap();
  const revealEntries = entries => {
    const batches = new Map();
    for (const {target, isIntersecting, boundingClientRect: rect, rootBounds, intersectionRect} of entries) {
      const wasVisible = target.classList.contains("is-section-visible");
      if (!isIntersecting) {
        target.classList.toggle("is-section-above", rect.bottom <= (rootBounds?.top ?? 0));
        target.classList.remove("is-section-visible", "is-section-restored", "is-section-leaving");
        target.style.setProperty("--lux-reveal-delay", "0ms");
        previousHeight.delete(target);
        continue;
      }

      const visible = intersectionRect?.height ?? rect.height;
      // Soften only the last sliver. If a reader reverses, restore immediately
      // without waiting for the original stagger or replaying an entrance.
      const edge = Math.min(rect.height * .38, narrow.matches ? 28 : 48);
      const leaving = visible < edge && visible < previousHeight.get(target);
      if (leaving) target.style.setProperty("--lux-reveal-delay", "0ms");
      target.classList.toggle("is-section-leaving", leaving);
      previousHeight.set(target, visible);
      if (wasVisible) continue;

      const scope = target.closest(panels) || document;
      // Jumps to a bookmark, a restored tab or a new reader can put an entire
      // screen into view in one frame. Do not make the reader wait for it.
      if (rootBounds && rect.top > rootBounds.top + 64 && rect.bottom < rootBounds.bottom - 64) {
        target.classList.add("is-section-restored", "is-section-visible");
        continue;
      }
      if (!batches.has(scope)) batches.set(scope, []);
      batches.get(scope).push({target, rect});
    }
    for (const batch of batches.values()) {
      // Neighbouring photos and titles follow visual order rather than DOM
      // order. A long row should settle as quickly as a pair of cards.
      batch.sort((a,b) => a.rect.top - b.rect.top || a.rect.left - b.rect.left);
      const step = narrow.matches ? 36 : 55;
      const limit = narrow.matches ? 72 : 165;
      batch.forEach(({target}, index) => {
        target.style.setProperty("--lux-reveal-delay", Math.min(index * step, limit) + "ms");
        target.classList.add("is-section-visible");
      });
    }
  };
  // The page passes under the fixed masthead. A reader opens above it
  // and keeps the full viewport, including its own top edge.
  const barHeight = document.querySelector(".lux-header")?.offsetHeight || 0;
  const makeObserver = inset => new IntersectionObserver(revealEntries, {
    rootMargin: inset ? `-${inset}px 0px 0px` : "0px", threshold: [0, .04, .1, .2, .38, 1],
  });
  const observer = makeObserver(barHeight);
  let readerObserver;
  const prepare = (element, bounds, viewportHeight, initial) => {
    element.classList.add("lux-section-motion");
    if (bounds?.width && bounds.height) {
      if (bounds.bottom <= 0) element.classList.add("is-section-above");
      else if (bounds.top < viewportHeight) {
        element.classList.add("is-section-visible");
        if (initial) element.classList.add("is-section-restored");
      }
    }
    if (barHeight && element.closest(panels)) (readerObserver ??= makeObserver(0)).observe(element);
    else observer.observe(element);
  };
  const observeContent = (area, initial = false) => {
    const selector = `${groups}, ${textSelector}, .fade-in-up, .reveal-on-scroll`;
    const nodes = [...(area.matches?.(selector) ? [area] : []), ...area.querySelectorAll(selector)];
    const candidates = nodes.filter(element => !element.closest(protectedUI) && !element.matches(".opacity-0") &&
      element.closest(textAreas) && !element.closest(".lux-section-motion"));
    // Clear legacy motion first, then measure the batch before applying classes.
    candidates.forEach(element => element.classList.remove("fade-in-up", "reveal-on-scroll"));
    const pending = [];
    candidates.forEach((element) => {
      const group = element.matches(groups);
      if (!group && (!element.matches(textSelector) || element.querySelector(textSelector) ||
          element.querySelector(componentUI) || element.closest(groups))) return;
      const computed = getComputedStyle(element);
      if (computed.display === "contents" || ["sticky", "fixed"].includes(computed.position) || computed.backgroundAttachment?.includes("fixed")) return;
      // Never fade out text already painted before deferred scripts ran.
      // Measure before adding motion classes, including restored scroll positions.
      const bounds = initial ? element.getBoundingClientRect() : null;
      pending.push({element, bounds, group, restored: element.closest(panels)?.scrollTop > 0});
    });
    const viewportHeight = initial && pending.length ? document.documentElement.clientHeight : 0;
    pending.forEach(({element, bounds, group, restored}) => {
      if (element.closest(".lux-section-motion")) return;
      if (group) element.classList.add("is-section-block");
      if (restored) element.classList.add("is-section-restored", "is-section-visible");
      prepare(element, bounds, viewportHeight, initial);
    });
  };
  (root === document ? root.querySelectorAll(textAreas) : [root]).forEach(area => observeContent(area, root === document));
  const protectedMedia = [
    "[hidden]", "[aria-hidden=true]", "nav", ".lux-header", ".lux-footer", ".lux-newsletter",
    independent, ".lux-gallery-stage", ".lux-flip-orbit", ".lux-service-bento",
    ".lux-home-service-card", ".tc-media", ".tc-contact", ".lux-advantage-item", ".lux-new-filmstrip", ".lux-cert-network-story",
    ".lux-home-exhibition-card", ".lux-collection-film",
    "[data-about-story]", "[data-chef-carousel]", "[data-exhibition-map]",
    ".lux-product-gallery", ".lux-product-thumb", ".lux-product-storage-gallery", ".lux-product-image-lightbox", ".lux-partnership-lightbox",
    "#sourcing-export", "#market-entry", ".cooperation-banner", ".lux-vision-parallax",
  ].join(",");
  const observeMedia = (scope) => {
    const media = scope.matches?.("img, video") ? [scope] : scope.querySelectorAll("img, video");
    const pending = [];
    media.forEach(element => {
      if (element.closest(".lux-section-motion") || element.closest(protectedMedia) || !element.closest(areas)) return;
      const position = getComputedStyle(element).position;
      if (position === "fixed" || position === "sticky") return;
      pending.push({element, bounds: element.getBoundingClientRect(), backdrop: position === "absolute"});
    });
    if (!pending.length) return;
    const viewportHeight = document.documentElement.clientHeight;
    pending.forEach(({element, bounds, backdrop}) => {
      element.classList.remove("fade-in-up", "reveal-on-scroll");
      element.classList.add("is-section-media");
      if (backdrop) element.classList.add("is-section-backdrop");
      prepare(element, bounds, viewportHeight, scope === document);
    });
  };
  observeMedia(root);
  if (root === document) new MutationObserver((records) => {
    records.forEach(record => {
      if (record.type === "attributes" && !record.target.hidden) {
        observeContent(record.target);
        observeMedia(record.target);
      } else record.addedNodes.forEach(node => {
        if (node.nodeType !== 1) return;
        observeContent(node);
        observeMedia(node);
      });
    });
  }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden"] });
};
