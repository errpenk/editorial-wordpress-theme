// Keep links, notes and nutrition labels in previously rendered product pages.
function luxUpgradeProductSpecs(body, lang) {
  const section = body.querySelector(".lux-product-specs");
  if (!section) return;
  // Older page caches placed the media strip before the facts.
  const strip = section.previousElementSibling;
  if (strip?.matches(".lux-product-showcase-videos")) strip.before(section);
  if (section.querySelector(":scope > dl")) return;
  const table = section.querySelector(":scope > table");
  const facts = Array.from(table ? table.rows : section.children);
  if (!facts.length || !facts.every(item => item.children.length === 2 &&
    item.firstElementChild.matches(table ? "th" : "span") &&
    item.lastElementChild.matches(table ? "td" : "strong"))) return;

  const list = document.createElement("dl");
  const label = luxProductCopy("product-specifications");
  if (label) list.setAttribute("aria-label", label);
  for (const fact of facts) {
    const group = document.createElement("div");
    if (fact.classList.contains("lux-product-nutrition")) group.className = "lux-product-nutrition";
    const term = document.createElement("dt");
    const detail = document.createElement("dd");
    term.append(...fact.firstElementChild.childNodes);
    detail.append(...fact.lastElementChild.childNodes);
    group.append(term, detail);
    list.append(group);
  }
  section.replaceChildren(list);
}

function luxBindProductOverview(body, lang) {
  const table = body.querySelector(".lux-product-summary-table > table");
  if (!table || typeof ResizeObserver === "undefined" || body.querySelector(".lux-format-overview")) return;
  const remaining = Array.from(table.querySelectorAll(":scope > tbody > tr")).slice(4);
  if (remaining.length < 2) return;

  const section = table.parentElement;
  const viewport = document.createElement("div");
  viewport.id = "lux-product-overview";
  viewport.className = "lux-product-overview";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "lux-product-overview-toggle";
  toggle.setAttribute("aria-controls", viewport.id);
  toggle.innerHTML = '<svg class="lux-lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
  table.before(viewport, toggle);
  viewport.append(table);

  // Measure the fifth row after wrapping, font swaps and changes in reader width.
  const observer = new ResizeObserver(() => {
    if (!table.isConnected) return observer.disconnect();
    viewport.style.setProperty("--preview-height", remaining[0].offsetTop + "px");
  });
  observer.observe(table);

  const expand = lang === "zh" ? "展开产品信息表格" : "Expand product overview table";
  const collapse = lang === "zh" ? "收起产品信息表格" : "Collapse product overview table";
  const setExpanded = expanded => {
    viewport.classList.toggle("is-collapsed", !expanded);
    remaining.forEach(row => { row.inert = !expanded; });
    toggle.setAttribute("aria-expanded", String(expanded));
    toggle.setAttribute("aria-label", expanded ? collapse : expand);
  };
  setExpanded(false);
  toggle.addEventListener("click", () => {
    const opening = toggle.getAttribute("aria-expanded") === "false";
    setExpanded(opening);
    if (!opening) section.scrollIntoView({ block: "start", behavior: "instant" });
  });
}

function initLuxProductDetails() {
  const page = document.querySelector("[data-product-page-reader]");
  const lang = document.documentElement.lang?.startsWith("zh") ? "zh" : "en";
  if (page) {
    const body = page.querySelector(".lux-product-body");
    if (body) {
      luxUpgradeProductSpecs(body, lang);
      luxBindProductOverview(body, lang);
      const hero = body.querySelector(".lux-product-hero");
      if (hero && !hero.querySelector(".lux-product-gallery")) luxProductInfo(hero, lang);
      luxBindProductGallery(page, body, lang);
      luxPageRecommendations(page, body, lang, luxProductLabels(lang));
    }
    return;
  }
  const feature = document.querySelector(".lux-collection-film");
  if (feature) luxCollectionPlayer(feature, lang);
  const products = window.LUXUREAT_PRODUCT_DATA?.products || {};
  const requestedProduct = new URLSearchParams(location.search).get("product");

  if (!Object.keys(products).length) return;
  // WordPress publishes a canonical document for each product. Keep links
  // native, including browser history, modifier keys and opens in a new tab.
  const hrefFor = key => Object.hasOwn(products, key) ? luxProductUrl(products[key]?.url) : "";
  const navigate = event => {
    const trigger = event.target.closest("[data-product-open]");
    if (!trigger || trigger.closest("a[href]") || event.defaultPrevented) return;
    if (event.type === "keydown" && (!["Enter", " "].includes(event.key) || trigger.getAttribute("role") !== "button")) return;
    const href = hrefFor(trigger.dataset.productOpen);
    if (!href) return;
    event.preventDefault();
    location.assign(href);
  };
  document.addEventListener("click", navigate);
  document.addEventListener("keydown", navigate);
  const followBookmark = () => {
    const id = location.hash.startsWith("#product-") ? location.hash.slice(9) : "";
    const href = hrefFor(id) || (requestedProduct && hrefFor(`${lang}-${requestedProduct}`));
    if (href && href !== location.href) location.replace(href);
  };
  window.addEventListener("hashchange", followBookmark);
  followBookmark();
}

if (document.readyState === "complete") initLuxProductDetails();
else document.addEventListener("DOMContentLoaded", initLuxProductDetails, { once: true });
