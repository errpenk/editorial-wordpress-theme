// Take only the collection-specific parts of the WordPress page. Keep the
// category strip, toolbar and their focus/scroll state mounted throughout.
function luxCataloguePage(doc) {
  const block = doc.querySelector(".lux-products-main > .lux-dark-photo-block");
  const title = block?.querySelector("h1");
  const selected = doc.querySelector('a[data-product-category][aria-current="page"]');
  if (!title || !selected || !doc.querySelector("[data-caviar-grid]")) return null;
  const lead = doc.createElement("header");
  lead.className = "lux-page-intro";
  lead.append(title);
  const copy = block.querySelector(".lux-hero-support");
  if (copy) lead.append(copy);
  // Keep the WordPress collection links with the introduction, including
  // when a category wraps its copy alongside a film.
  const collections = block.querySelector(".lux-catalogue-switch");
  if (collections) lead.append(collections);
  const cover = block.querySelector(":scope > .lux-dark-photo-bg");
  cover?.classList.add("lux-catalogue-cover");
  block.classList.add("lux-catalogue-intro");
  return {
    category: selected.dataset.productCategory, lead, cover, block,
    story: doc.createElement("div"),
    trail: doc.querySelector(".lux-products-main > .lux-catalogue-trail"),
    promo: doc.querySelector(".lux-products-main > .lux-promo-banner"),
    title: doc.title,
    headLinks: Array.from(doc.querySelectorAll('link[rel="canonical"],link[hreflang]')),
    languageMenu: doc.querySelector(".lux-actions .lux-lang"),
    description: doc.querySelector('meta[name="description"]')?.content
  };
}

function luxCatalogueSwitch(nav, links, initial, render) {
  let current = location.href.split("#")[0];
  const pages = new Map([[current, initial]]);
  const categories = [...links, ...nav.querySelectorAll("a")];
  const error = document.createElement("p");
  error.setAttribute("role", "status");
  error.className = "lux-catalogue-error";
  error.textContent = document.documentElement.lang.startsWith("zh") ? "分类加载失败，请重新选择。" : "Could not load this category. Please try again.";
  let request = 0;
  const show = (url, page) => {
    const top = nav.getBoundingClientRect().top;
    const previous = pages.get(current);
    current = url;
    previous.cover?.remove();
    previous.story?.remove();
    page.lead.style.minHeight = "";
    previous.lead.replaceWith(page.lead);
    previous.promo?.remove();
    previous.block.replaceWith(page.block);
    if (page.promo) page.block.after(page.promo);
    previous.trail?.remove();
    if (page.trail) page.block.parentElement.append(page.trail);
    luxCatalogueIntro(page);
    const film = page.block.querySelector(".lux-collection-film:not(:has(.lux-film-controls))");
    if (film) luxCollectionPlayer(film, document.documentElement.lang.startsWith("zh") ? "zh" : "en");
    document.title = page.title;
    // A translated link can disappear between categories. Reuse the target
    // page's actual set rather than lining up unrelated links by position.
    previous.headLinks?.forEach(link => link.remove());
    if (page.headLinks) document.head.append(...page.headLinks);
    previous.languageMenu?.remove();
    if (page.languageMenu) document.querySelector(".lux-actions .lux-menu")?.before(page.languageMenu);
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = page.description || "";
    for (const link of categories) {
      if ((link.dataset.productCategory || link.dataset.cataloguePick) === page.category) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    render(page);
    const selected = nav.querySelector("a[aria-current]");
    if (selected) {
      const strip = selected.parentElement;
      const left = selected.offsetLeft - strip.scrollLeft;
      if (left < 0 || left + selected.offsetWidth > strip.clientWidth) {
        strip.scrollLeft = selected.offsetLeft - (strip.clientWidth - selected.offsetWidth) / 2;
      }
    }
    // A longer translated lead can wrap differently. Compensate in the same
    // layout pass, before paint, without scrolling to the top or to the grid.
    const delta = nav.getBoundingClientRect().top - top;
    if (delta < 0 && window.scrollY + delta <= 0) {
      // Near the top, there is no scroll range above the shorter lead.
      page.lead.style.minHeight = (page.lead.getBoundingClientRect().height - delta) + "px";
    } else if (delta) window.scrollBy({top: delta, behavior: "instant"});
  };
  const select = async event => {
    const link = event.currentTarget;
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey ||
        link.hash || (link.target && link.target !== "_self") || link.origin !== location.origin) return;
    event.preventDefault();
    const id = ++request;
    const url = link.href;
    error.remove();
    nav.removeAttribute("aria-busy");
    if (url === current) return;
    nav.setAttribute("aria-busy", "true");
    try {
      if (!pages.has(url)) {
        const response = await window.luxFetchContent(url, {cache: "no-store"});
        if (!response.ok || response.url !== url) throw new Error("Category unavailable");
        const html = await response.text();
        if (id !== request) return;
        const page = luxCataloguePage(new DOMParser().parseFromString(html, "text/html"));
        if (!page || page.category !== (link.dataset.productCategory || link.dataset.cataloguePick)) throw new Error("Category mismatch");
        pages.set(url, page);
      }
      history.pushState(null, "", url);
      show(url, pages.get(url));
    } catch {
      if (id === request) nav.append(error);
    } finally {
      if (id === request) nav.removeAttribute("aria-busy");
    }
  };
  for (const link of categories) {
    const warm = () => {
      if (!pages.has(link.href) && typeof luxPrefetchContent === "function") luxPrefetchContent(link.href);
    };
    link.addEventListener("pointerenter", warm);
    link.addEventListener("focus", warm);
    link.addEventListener("click", select);
  }
  window.addEventListener("popstate", () => {
    ++request;
    error.remove();
    nav.removeAttribute("aria-busy");
    const url = location.href.split("#")[0];
    if (url === current) return;
    if (pages.has(url)) show(url, pages.get(url));
    else location.reload();
  });
}

// Keep the full WordPress introduction, photo and share controls with the
// collection film below the grid. The title and section links stay above it.
function luxCatalogueIntro(page) {
  window.luxMountTextShare?.(page.lead);
  if (!page.story) return;
  page.story.className = "lux-catalogue-story";
  page.story.append(...page.lead.querySelectorAll(".lux-hero-support, .lux-text-share"));
  if (page.cover) page.block.before(page.cover);
  page.block.before(page.story);
}

function luxCatalogueNavigation(controls, pageNav, links, lang, render) {
  if (!links.length || !controls.previousElementSibling?.matches(".lux-dark-photo-block")) return;
  const page = luxCataloguePage(document);
  if (!page) return;
  const head = document.createElement("div");
  const tabs = document.createElement("nav");
  head.className = "lux-catalogue-nav";
  tabs.className = "lux-catalogue-picks";
  tabs.setAttribute("aria-label", lang === "zh" ? "产品分类" : "Categories");
  const catalogue = window.LUXUREAT_PRODUCT_DATA?.products;
  const products = Object.values(catalogue || {});
  const coverFor = category => products.find(p => p.image && p.categories?.length === 1 && p.categories[0] === category) ||
    products.find(p => p.image && (p.category === category || p.categories?.includes(category)));
  for (const link of links) {
    const category = link.dataset.productCategory;
    const tab = document.createElement("a");
    tab.href = link.href;
    tab.dataset.cataloguePick = category;
    if (link.hasAttribute("aria-current")) tab.setAttribute("aria-current", "page");
    // All categories uses a small still life drawn from the same product art.
    const covers = category === "all" ? ["olive-oil", "truffle", "caviar"].map(coverFor) : [coverFor(category)];
    for (const item of covers) {
      if (!item) continue;
      const image = new Image(144,144);
      image.alt = "";
      image.decoding = "async";
      image.sizes = "(max-width: 480px) 30vw, 144px";
      if (item.imageSrcset) image.srcset = item.imageSrcset;
      image.src = item.thumbnail || item.image;
      tab.append(image);
    }
    const label = document.createElement("span");
    label.className = "lux-catalogue-label";
    label.textContent = link.textContent.trim();
    if (catalogue) {
      const total = luxCatalogueEntries(catalogue, lang, category).length;
      const count = document.createElement("small");
      count.className = "lux-filter-count";
      count.textContent = String(total);
      link.append(count);
      const quantity = lang === "zh" ? `，${total} 款产品` : `, ${total} ${total === 1 ? "product" : "products"}`;
      link.setAttribute("aria-label", label.textContent + quantity);
    }
    tab.append(label);
    tabs.append(tab);
  }
  head.append(tabs);
  page.block.before(page.lead);
  controls.after(head);
  pageNav.after(page.block);
  luxCatalogueIntro(page);
  const selected = tabs.querySelector("[aria-current]");
  if (selected) tabs.scrollLeft = selected.offsetLeft - (tabs.clientWidth - selected.offsetWidth) / 2;
  luxCatalogueSwitch(head, links, page, render);
}
