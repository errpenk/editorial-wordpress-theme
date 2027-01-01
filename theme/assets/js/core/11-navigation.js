const luxNav = document.querySelector(".lux-nav");
const luxMenu = document.querySelector(".lux-menu");

const luxHeader = document.querySelector(".lux-header");
const luxHomeFrame = document.querySelector(".lux-home-page .lux-home-hero > .absolute");
if (luxHeader && luxHomeFrame) {
  // The hero also contains the white introduction. Track only its dark media frame.
  const syncHeaderSurface = () => {
    luxHeader.classList.toggle("is-scrolled", luxHomeFrame.getBoundingClientRect().bottom < luxHeader.offsetHeight);
  };
  // The initial observer delivery follows layout. Only measure synchronously
  // on history restoration and browsers without intersection support.
  window.addEventListener("pageshow", event => {
    if (event.persisted) syncHeaderSurface();
  });
  if ("IntersectionObserver" in window) {
    let surfaceObserver;
    const watchHeaderEdge = () => {
      surfaceObserver?.disconnect();
      surfaceObserver = new IntersectionObserver(([entry]) => {
        luxHeader.classList.toggle("is-scrolled", !entry.isIntersecting);
      }, { rootMargin: `-${luxHeader.offsetHeight}px 0px 0px` });
      surfaceObserver.observe(luxHomeFrame);
    };
    if ("ResizeObserver" in window) new ResizeObserver(watchHeaderEdge).observe(luxHeader);
    else {
      watchHeaderEdge();
      window.addEventListener("resize", watchHeaderEdge);
    }
  } else {
    syncHeaderSurface();
    window.addEventListener("scroll", syncHeaderSurface, { passive: true });
    window.addEventListener("resize", syncHeaderSurface);
  }
}

if (luxNav && luxMenu) {
  const language = document.documentElement.lang?.startsWith("zh") ? "zh" : "en";
  const pathParts = location.pathname.split("/").filter(Boolean);
  const isStaticPage = location.pathname.endsWith(".html");
  const currentSlug = isStaticPage
    ? (pathParts[pathParts.length - 1] || "index.html").replace(/\.html$/, "")
    : (!pathParts.length || pathParts[pathParts.length - 1] === "en" ? "index" : pathParts[pathParts.length - 1]);
  const categoryPaths = window.LUXUREAT_CATEGORY_PATHS || {};
  const collections = Object.values(categoryPaths);
  // Older navigation and collection cards linked directly to the grid. Leave
  // incoming bookmarks and deliberate in-page jumps to the browser.
  for (const link of document.querySelectorAll('a[href$="#product-catalogue"]')) {
    if (link.origin !== location.origin) continue;
    if (link.hasAttribute("data-product-category") ||
        (link.pathname !== location.pathname && collections.includes(link.pathname))) link.hash = "";
  }
  const currentPage = collections.includes(location.pathname) ? "product.html" : `${currentSlug}.html`;
  // Keep the server's published links and titles; only enrich known pages with submenus.
  const pageItems = Array.from(luxNav.querySelectorAll(":scope > a"), (link) => {
    const slug = new URL(link.href, location.href).pathname.split("/").filter(Boolean).pop();
    const href = `${!slug || slug === "en" || slug === "zh" ? "index" : slug.replace(/\.html$/, "")}.html`;
    let sections = [];
    if (link.dataset.luxNavSections) {
      try {
        const items = JSON.parse(link.dataset.luxNavSections);
        if (Array.isArray(items)) sections = items.filter(item =>
          Array.isArray(item) && typeof item[0] === "string" && item[0].trim() &&
          typeof item[1] === "string" && /^(?:[a-zA-Z][\w-]*|\/(?:[a-z0-9-]+\/)+)$/.test(item[1]));
      } catch { /* Leave a damaged submenu closed and keep its published page link. */ }
    }
    return [href, link.textContent.trim(), sections, link];
  });

  const narrowMenu = window.matchMedia("(max-width: 767px)");
  let sectionHoverTimer;
  const cancelSectionHover = () => clearTimeout(sectionHoverTimer);
  const onSectionHover = (item, show) => {
    item.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse" || narrowMenu.matches || !luxNav.classList.contains("open")) return;
      if (item.classList.contains("is-expanded")) return;
      // Allow diagonal movement across sibling rows into the open flyout.
      sectionHoverTimer = setTimeout(show, luxNav.querySelector(".is-expanded") ? 180 : 70);
    });
    item.addEventListener("pointerleave", cancelSectionHover);
  };
  const collapseSections = () => {
    cancelSectionHover();
    for (const section of luxNav.children) {
      section.classList.remove("is-expanded");
      section.inert = false;
      const flyout = section.querySelector(".lux-nav-flyout");
      if (flyout) flyout.inert = true;
      section.querySelector(".lux-nav-toggle")?.setAttribute("aria-expanded", "false");
      for (const control of section.querySelectorAll(":scope > a, :scope > button")) control.inert = false;
    }
  };
  luxNav.replaceChildren(...pageItems.map(([, label, sections, link], itemIndex) => {
    const item = document.createElement("div");
    item.className = "lux-nav-item";

    item.appendChild(link);

    if (!sections.length) {
      onSectionHover(item, collapseSections);
      return item;
    }

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "lux-nav-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.setAttribute("aria-controls", `lux-nav-flyout-${itemIndex}`);
    toggle.setAttribute("aria-label", language === "zh" ? `展开${label}子菜单` : `Expand ${label} submenu`);
    toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
    item.appendChild(toggle);

    const flyout = document.createElement("div");
    flyout.className = "lux-nav-flyout";
    flyout.inert = true;
    flyout.id = `lux-nav-flyout-${itemIndex}`;
    flyout.setAttribute("aria-label", `${label} sections`);
    sections.forEach(([sectionLabel, target]) => {
      const sectionLink = document.createElement("a");
      sectionLink.href = target.startsWith("/") ? target : link.href + "#" + target;
      sectionLink.textContent = sectionLabel;
      flyout.appendChild(sectionLink);
    });
    item.appendChild(flyout);

    const back = document.createElement("button");
    back.className = "lux-nav-back";
    back.type = "button";
    back.textContent = label;
    back.setAttribute("aria-label", language === "zh" ? "返回菜单" : "Back to menu");
    flyout.prepend(back);
    const closeSection = () => {
      collapseSections();
      toggle.focus({preventScroll: true});
    };
    const showSection = () => {
      collapseSections();
      item.classList.add("is-expanded");
      flyout.inert = false;
      toggle.setAttribute("aria-expanded", "true");
      flyout.scrollTop = 0;
      if (narrowMenu.matches) {
        for (const sibling of luxNav.children) sibling.inert = sibling !== item;
        link.inert = toggle.inert = true;
        back.focus({preventScroll: true});
      }
    };
    back.addEventListener("click", closeSection);
    onSectionHover(item, showSection);
    toggle.addEventListener("click", () => {
      if (item.classList.contains("is-expanded")) closeSection();
      else showSection();
    });
    const parent = link.cloneNode(true);
    parent.className = "lux-nav-parent";
    parent.removeAttribute("aria-current");
    parent.textContent = language === "zh" ? "查看全部" : "View all";
    back.after(parent);
    return item;
  }));

  // Catalogue tabs can change the URL without rebuilding the header. Match
  // complete paths so a detail slug cannot highlight an unrelated menu item.
  const navPath = path => path.replace(/(?:\/index)?\.html$/, "").replace(/\/+$/, "");
  const syncCurrentNav = () => {
    const path = navPath(location.pathname);
    const section = path.replace(/\/news\/[^/]+$/, "/brand");
    const catalogue = collections.some(target => navPath(target) === path);
    for (const [page,,, link] of pageItems) {
      const target = navPath(link.pathname);
      const exact = path === target;
      let current = exact || (page !== "index.html" && (section === target || section.startsWith(target + "/"))) ||
        (page === "product.html" && (catalogue || path === target.replace(/\/product$/, "/new")));
      for (const child of link.parentElement.querySelectorAll(".lux-nav-flyout > a:not(.lux-nav-parent)")) {
        if (navPath(child.pathname) === path && (!child.hash || child.hash === location.hash)) {
          child.setAttribute("aria-current", child.hash ? "location" : "page");
          current = true;
        } else child.removeAttribute("aria-current");
      }
      link.classList.toggle("active", current);
      if (current) link.setAttribute("aria-current", exact ? "page" : "location");
      else link.removeAttribute("aria-current");
    }
  };
  syncCurrentNav();

  // Reuse the published contact destination in the desktop utility row.
  const contact = [...luxNav.querySelectorAll(".lux-nav-item > a")].find(anchor =>
    /\/contact(?:\.html|\/)?$/.test(anchor.pathname));
  if (contact && luxHeader && !luxHeader.querySelector(".lux-contact-action")) {
    const action = contact.cloneNode(true);
    action.className = "lux-contact-action";
    luxHeader.append(action);
  }

  const footerNav = document.querySelector(".lux-footer nav");
  if (footerNav) {
    footerNav.querySelectorAll("a[href]").forEach(link => {
      const path = new URL(link.href, location.href).pathname;
      const active = path === location.pathname || (path !== '/' && path !== '/en/' && location.pathname.startsWith(path));
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
  }

  // WordPress has already resolved the public translation (or language home).
  if (pageItems.some(([href]) => href === currentPage) || currentPage === "new.html") {
    const headings = document.querySelectorAll("body > header:not(.lux-header) h1, body > section h1, body > section h2, main h1, main h2");
    headings.forEach((heading, index) => {
      heading.id ||= `section-${index + 1}`;
      heading.classList.add("lux-section-anchor");
    });
    if (location.hash.startsWith("#section-")) {
      requestAnimationFrame(() => document.querySelector(location.hash)?.scrollIntoView());
    }
  }

  if (language === "zh") {
    luxMenu.dataset.closed = "目录";
    luxMenu.textContent = "目录";
  }
  let menuScrollY = 0;
  const setOpen = (open) => {
    if (open) {
      syncCurrentNav();
      menuScrollY = window.scrollY;
      document.body.style.setProperty("--lux-menu-scroll-top", `-${menuScrollY}px`);
      document.body.classList.add("lux-menu-open");
    } else if (document.body.classList.contains("lux-menu-open")) {
      document.body.classList.remove("lux-menu-open");
      document.body.style.removeProperty("--lux-menu-scroll-top");
      window.scrollTo(0, menuScrollY);
    }
    luxNav.inert = !open;
    luxNav.classList.toggle("open", open);
    luxHeader?.classList.toggle("is-menu-open", open);
    luxMenu.setAttribute("aria-expanded", String(open));
    luxMenu.textContent = open ? luxMenu.dataset.open : luxMenu.dataset.closed;
    if (!open) {
      collapseSections();
    }
  };

  window.addEventListener("pageshow", (event) => { if (event.persisted) setOpen(false); });

  luxMenu.addEventListener("click", () => {
    setOpen(!luxNav.classList.contains("open"));
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth >= 1280 && luxNav.classList.contains("open")) setOpen(false);
  });

  luxNav.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", event => { if (!event.defaultPrevented) setOpen(false); });
  });

  narrowMenu.addEventListener("change", collapseSections);
  document.addEventListener("click", event => {
    if (luxNav.classList.contains("open") && !luxNav.contains(event.target) &&
        !event.target.closest(".lux-menu,.lux-global-search-trigger,dialog") && !document.querySelector("dialog[open]")) setOpen(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !luxNav.classList.contains("open") || document.querySelector("dialog[open]")) return;
    if (narrowMenu.matches && luxNav.querySelector(".is-expanded")) {
      luxNav.querySelector(".is-expanded .lux-nav-back").click();
      return;
    }
    setOpen(false);
    luxMenu.focus();
  });
}

function luxInitCornerActions() {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "lux-corner-action lux-back-to-top";
  button.title = document.documentElement.lang?.startsWith("zh") ? "返回顶部" : "Back to top";
  button.setAttribute("aria-label", button.title);
  button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16"/><path d="M5 13l7-7 7 7M12 6v15"/></svg>';
  const update = () => {
    const hide = window.scrollY <= 360;
    if (button.hidden !== hide) button.hidden = hide;
  };
  button.hidden = true;
  document.body.append(button);
  window.addEventListener("scroll", update, { passive: true });
  window.addEventListener("pageshow", update);
  button.addEventListener("click", event => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
    if (event.detail === 0) document.querySelector(".lux-menu")?.focus({ preventScroll: true });
  });

  // Watch the bottom row without reading layout on every scroll. The
  // original wrappers survive the product gallery and share enhancements.
  const banner = document.querySelector(".lux-cookie-banner");
  const catalogue = document.querySelector(".lux-products-main [data-caviar-grid]");
  const product = catalogue || document.querySelector("[data-product-page-reader]");
  let guard;
  const protectActions = () => {
    if (!product || !window.IntersectionObserver) return;
    guard?.disconnect();
    const offset = parseFloat(getComputedStyle(button).bottom) || 0;
    const margin = Math.max(0, innerHeight - offset - 54);
    const active = new Set();
    guard = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) active.add(entry.target);
        else active.delete(entry.target);
      }
      document.body.classList.toggle("lux-corners-busy", active.size > 0);
    }, { rootMargin: `-${margin}px 0px -${Math.max(0, offset - 8)}px 0px` });
    if (catalogue) {
      // The grid survives sorting and category changes, but its cards are replaced.
      document.body.classList.remove("lux-corners-busy");
      catalogue.querySelectorAll("[data-caviar-item] > div:last-child").forEach(node => guard.observe(node));
      return;
    }
    let controls = ".lux-product-purchase, .lux-catalogue-trail";
    if (matchMedia("(max-width: 1023px)").matches) controls += ", .lux-product-formats, .lux-product-after-purchase";
    product.querySelectorAll(controls).forEach(node => guard.observe(node));
  };
  if (product) {
    if (catalogue) new MutationObserver(protectActions).observe(catalogue, {childList:true});
    if (banner && window.ResizeObserver) new ResizeObserver(protectActions).observe(banner);
    protectActions();
    window.addEventListener("resize", protectActions, { passive: true });
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", luxInitCornerActions, { once: true });
else luxInitCornerActions();
