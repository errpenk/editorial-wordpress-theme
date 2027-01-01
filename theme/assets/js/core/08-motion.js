const initLuxMobileParallax = () => {
  const targets = [...document.querySelectorAll(".bg-fixed, .lux-partnership-parallax, .lux-vision-parallax, .cooperation-banner, .lux-market-banner")];
  if (!targets.length) return;
  const mobile = matchMedia("(max-width: 960px), (hover: none), (pointer: coarse)");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let layers = [];
  let frame = 0;
  const update = () => {
    frame = 0;
    const height = document.documentElement.clientHeight;
    layers.forEach(({ target, layer }) => {
      const bounds = target.getBoundingClientRect();
      if (bounds.bottom <= 0 || bounds.top >= height) return;
      const offset = Math.max(-72, Math.min(72, (height / 2 - bounds.top - bounds.height / 2) * .18));
      layer.style.transform = `translateY(${offset.toFixed(2)}px)`;
    });
  };
  const schedule = () => {
    if (layers.length && !frame) frame = requestAnimationFrame(update);
  };
  const sync = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    layers.forEach(({ target, layer }) => { target.classList.remove("lux-mobile-parallax"); layer.remove(); });
    layers = [];
    if (!mobile.matches || reduced.matches) return;
    layers = targets.map(target => {
      const layer = document.createElement("div");
      layer.className = "lux-mobile-parallax-layer";
      layer.setAttribute("aria-hidden", "true");
      target.classList.add("lux-mobile-parallax");
      target.prepend(layer);
      return { target, layer };
    });
    schedule();
  };
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule, { passive: true });
  mobile.addEventListener("change", sync);
  reduced.addEventListener("change", sync);
  sync();
};

// Watch individual drawings, not the top of a section. In a long row the
// last icon may be several mobile screens below the first.
const initLuxIconMotion = () => {
  if (!("IntersectionObserver" in window)) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const selector = [
    "svg:is(.lux-symbol,.lux-city-symbol,.lux-lucide,.lux-brand-promise-icon,.lux-filmstrip-icon,.tc-icon,.tc-check,.lux-share-brand,[aria-hidden=true][stroke=currentColor])",
    ".lux-corner-action svg", ".lux-gallery-play svg", ".lux-nav-toggle svg", ".lux-menu",
    ".lux-osm-marker", ".lux-down-hover > span[aria-hidden=true]",
    ":is(.lux-brand-news-event-link,.lux-brand-news-links > a) > span[aria-hidden=true]:last-child",
  ].join(",");
  const playing = new Map();
  let visible = new WeakSet();
  const release = icon => {
    clearTimeout(playing.get(icon));
    playing.delete(icon);
    icon.classList.remove("is-icon-playing");
  };
  const leave = icon => {
    if (visible.delete(icon)) icon.classList.add("is-icon-away");
    if (playing.has(icon)) release(icon);
  };
  const play = icon => {
    if (playing.has(icon)) return;
    icon.classList.remove("is-icon-away");
    icon.classList.add("is-icon-playing");
    // Allow time for the reverse side of a filmstrip tile to come into view.
    const extended = icon.dataset.citySymbol || icon.classList.contains("lux-filmstrip-icon");
    playing.set(icon, setTimeout(() => release(icon), extended ? 1600 : 1150));
  };
  document.querySelectorAll("#cities .lux-ms-card").forEach(card => {
    const replay = event => {
      if (event.type === "pointerenter" && event.pointerType !== "mouse") return;
      const icon = card.querySelector(".lux-city-symbol");
      if (icon && visible.has(icon)) play(icon);
    };
    card.addEventListener("pointerenter", replay);
    card.addEventListener("focusin", replay);
  });
  const onView = entries => {
    if (reduced.matches) return;
    for (const {target, isIntersecting, intersectionRatio} of entries) {
      // Edge contact may still count as intersecting with zero pixels visible.
      if (!isIntersecting || intersectionRatio < .05 || !target.isConnected) {
        leave(target);
      } else if (intersectionRatio >= .6 && !visible.has(target)) {
        visible.add(target);
        play(target);
      }
    }
  };
  const header = document.querySelector(".lux-header")?.offsetHeight || 0;
  const threshold = [0, .05, .6];
  const observer = new IntersectionObserver(onView, {threshold, rootMargin: `-${header}px 0px 0px`});
  // Dialogs and fixed controls sit above the masthead. Applying its inset
  // here would permanently exclude their top row from the viewport.
  const overlay = new IntersectionObserver(onView, {threshold});
  let disconnectGuide;
  const watch = icon => {
    if (icon.closest(".lux-nav:not(.open)")) return;
    const floating = icon.closest(".lux-header,dialog,[popover],.lux-reader-body,.lux-product-body,.lux-footer-modal-body");
    (floating ? overlay : observer).observe(icon);
  };
  const forget = icon => {
    observer.unobserve(icon);
    overlay.unobserve(icon);
    leave(icon);
    icon.classList.remove("is-icon-away");
  };
  const scan = (node, visit) => {
    if (node.nodeType !== 1) return;
    if (node.matches(selector)) visit(node);
    node.querySelectorAll(selector).forEach(visit);
    if (node.id === "purchase-tab") scanGuide(node, visit);
  };
  // The guide constructs its controls inside an open shadow root before
  // mounting. Only inspect that component, never third-party widgets.
  const scanGuide = (host, visit) => {
    const root = host?.shadowRoot;
    if (!root) return;
    disconnectGuide?.();
    if (visit === forget) return;
    const bag = root.querySelector("#trigger svg");
    const panel = root.querySelector("#purchase");
    const wechat = root.querySelector("#weixin");
    const bar = panel?.querySelector(".order-nav");
    if (!bag || !bar || !wechat) return;
    const controls = panel.querySelectorAll("svg, .social img");
    let drawer;
    // The sticky order navigation masks part of the panel even on a
    // short screen. Resize with wrapped labels and changes in orientation.
    const update = () => {
      drawer?.disconnect();
      if (!panel.open) return controls.forEach(leave);
      drawer = new IntersectionObserver(onView, {
        root: panel, threshold, rootMargin: `-${bar.offsetHeight}px 0px 0px`,
      });
      controls.forEach(icon => drawer.observe(icon));
    };
    // A quick reopen can interrupt the close transition without the
    // dialog ever leaving the screen. Reset when its open state changes.
    const toggle = dialog => {
      if (dialog === panel) {
        if (panel.open) forget(bag);
        else overlay.observe(bag);
        update();
      } else {
        wechat.querySelectorAll("svg").forEach(wechat.open ? watch : forget);
      }
    };
    const dialogs = new MutationObserver(records => records.forEach(({target}) => toggle(target)));
    const resize = "ResizeObserver" in window ? new ResizeObserver(update) : null;
    resize?.observe(bar);
    for (const dialog of [panel, wechat]) {
      dialogs.observe(dialog, {attributeFilter:["open"]});
      toggle(dialog);
    }
    disconnectGuide = () => {
      dialogs.disconnect();
      resize?.disconnect();
      drawer?.disconnect();
      root.querySelectorAll("svg, .social img").forEach(forget);
      disconnectGuide = null;
    };
  };
  const mutations = new MutationObserver(records => {
    for (const {type, target, addedNodes, removedNodes} of records) {
      // The menu hides via visibility, which does not affect intersection.
      if (type === "attributes") {
        target.querySelectorAll(".lux-nav-toggle svg").forEach(target.classList.contains("open") ? watch : forget);
        continue;
      }
      removedNodes.forEach(node => { if (!node.isConnected) scan(node, forget); });
      addedNodes.forEach(node => { if (node.isConnected) scan(node, watch); });
    }
  });
  const sync = () => {
    if (reduced.matches) {
      mutations.disconnect();
      observer.disconnect();
      overlay.disconnect();
      disconnectGuide?.();
      playing.forEach((_, icon) => release(icon));
      visible = new WeakSet();
    } else {
      document.querySelectorAll(selector).forEach(watch);
      scanGuide(document.getElementById("purchase-tab"), watch);
      const nav = document.querySelector(".lux-header .lux-nav");
      if (nav) mutations.observe(nav, {attributeFilter:["class"]});
      mutations.observe(document.body, {childList:true, subtree:true});
    }
  };
  reduced.addEventListener?.("change", sync);
  sync();
};
