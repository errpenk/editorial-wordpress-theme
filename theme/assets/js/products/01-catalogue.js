const luxEscapeProductHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));

const luxProductCopy = key => window.LUXUREAT_SHARED?.copy?.[key] ?? "";
const luxProductLabels = lang => ({
  detail: lang === "zh" ? "查看详情" : "View Details",
  add: luxProductCopy("product-buy"),
  unavailable: luxProductCopy("product-unavailable"),
  stock: luxProductCopy("product-stock"),
  recent: luxProductCopy("product-recommendations"),
});
const luxProductStock = (product, labels) => product.available === false
  ? labels.unavailable
  : labels.stock && Number.isFinite(product.stockQuantity) ? `${product.stockQuantity} ${labels.stock}` : "";

function luxBuyButton(product, labels, buyClass = "", disabledClass = "") {
  const available = product.available !== false;
  const text = available ? labels.add : labels.unavailable;
  if (!text) return "";
  const style = available ? buyClass : disabledClass;
  return `<button type="button"${style ? ` class="${style}"` : ""} ${available ? "data-buy-soon" : "disabled"}>${luxEscapeProductHtml(text)}</button>`;
}

// Keep cards readable when an editor has withdrawn a product's photograph.
function luxProductCardText(product) {
  const heading = product.brand || product.series || product.title;
  const detail = [product.eyebrow, product.unit].filter(Boolean).join(" · ");
  return `<span class="lux-product-card-text"><span>${luxEscapeProductHtml(heading)}</span>${detail ? `<span>${luxEscapeProductHtml(detail)}</span>` : ""}</span>`;
}

const luxProductPrice = product => product.catalogOnly ? luxProductCopy("product-price-request") : product.priceText || "";

const luxProductUrl = href => {
  if (typeof href !== "string" || !href.trim()) return "";
  try {
    const url = new URL(href, location.href);
    if (/^https?:$/.test(url.protocol) && url.origin === location.origin) return url.href;
  } catch { /* Omit unusable editorial links. */ }
  return "";
};
const luxQuoteHref = () => {
  const href = luxProductUrl(window.LUXUREAT_SHARED?.pages?.cooperation?.url);
  if (!href) return "";
  const url = new URL(href);
  url.search = "";
  url.hash = "inquiry";
  return url.href;
};

// Shared by the grid and the category counts. A product can belong to
// several categories but only contributes one entry to the full catalogue.
function luxCatalogueEntries(products, lang, group) {
  return Object.entries(products).filter(([key, item]) =>
    key === `${lang}-${item?.id}` && luxProductUrl(item?.url) && (!group || group === "all" || (item.categories || [item.category]).includes(group)));
}
function renderLuxProductCatalog() {
  const grid = document.querySelector("[data-caviar-grid]");
  const data = window.LUXUREAT_PRODUCT_DATA;
  if (!grid || !data?.products) return;

  const lang = document.documentElement.lang?.startsWith("zh") ? "zh" : "en";
  const labels = luxProductLabels(lang);
  const group = document.querySelector('a[data-product-category][aria-current="page"]')?.dataset?.productCategory;
  const entries = luxCatalogueEntries(data.products, lang, group);
  if (!entries.length) return;
  // Match the head hint exactly. Only hinted images bypass the lazy
  // observer, which otherwise remeasures the tile before its frame mounts.
  const cardImage = product => {
    const hinted = product.preloadSizes && matchMedia(product.preloadMedia).matches;
    const sizes = hinted ? product.preloadSizes : "auto, (max-width: 767px) calc(100vw - 48px), (max-width: 1023px) 50vw, 33vw";
    return `loading="${hinted ? "eager" : "lazy"}"` + (product.imageSrcset
      ? ` srcset="${luxEscapeProductHtml(product.imageSrcset)}" sizes="${luxEscapeProductHtml(sizes)}"` : "");
  };
  grid.innerHTML = entries.map(([key, product], index) => `
    <article class="group cursor-pointer flex flex-col gap-6${product.catalogOnly ? " is-catalog-only" : ""}" data-caviar-item data-brand="${luxEscapeProductHtml(product.brand || "")}" data-species="${luxEscapeProductHtml((product.categories || [product.category || ""]).join(" "))}" data-product-type="${luxEscapeProductHtml(product.typeKey || "")}" data-price="${luxEscapeProductHtml(product.amount ?? "")}" data-recommendation="${index + 1}" data-title="${luxEscapeProductHtml(product.title)}">
      <div class="relative w-full aspect-[4/3] overflow-hidden bg-surface-container-low" data-product-open="${luxEscapeProductHtml(key)}" role="button" tabindex="0" aria-label="${luxEscapeProductHtml(labels.detail)}: ${luxEscapeProductHtml(product.title)}">
        ${product.thumbnail || product.image
          ? `<img class="absolute inset-0 w-full h-full object-contain transition-transform duration-700 group-hover:scale-105" width="720" height="540" decoding="async" ${cardImage(product)} src="${luxEscapeProductHtml(product.thumbnail || product.image)}" alt="${luxEscapeProductHtml(product.imageAlt ?? product.title)}">`
          : luxProductCardText(product)}
      </div>
      <div class="flex flex-col gap-2 border-t border-secondary/20 pt-4">
        <div class="flex justify-between items-start">
          <h2 class="font-headline-md text-headline-sm md:text-headline-md text-on-surface"><a href="${luxEscapeProductHtml(product.url)}" data-product-open="${luxEscapeProductHtml(key)}">${luxEscapeProductHtml(product.title)}</a></h2>
          ${luxProductPrice(product) ? `<span class="font-body-lg text-body-lg text-secondary${product.catalogOnly ? " lux-product-price is-inquiry" : ""}">${luxEscapeProductHtml(luxProductPrice(product))}</span>` : ""}
        </div>
        ${product.cardDesc ? `<p class="lux-product-card-description font-body-md text-body-md text-on-surface-variant">${luxEscapeProductHtml(product.cardDesc)}</p>` : ""}
        ${product.mainIngredients ? `<small class="lux-product-registration-line font-label-sm text-label-sm"><strong>${luxEscapeProductHtml(product.eyebrow)}</strong><b aria-hidden="true">/</b><span>${luxEscapeProductHtml(product.mainIngredients)}</span></small>` : ""}
        ${luxProductStock(product, labels) ? `<small class="font-label-sm text-label-sm uppercase tracking-widest ${product.available === false ? "text-error" : "text-primary"}">${luxEscapeProductHtml(luxProductStock(product, labels))}</small>` : ""}
        <div class="mt-4 flex items-center gap-4">
          ${luxBuyButton(product, labels, "lux-product-quote-link flex items-center justify-center border border-primary text-primary px-6 py-2 uppercase tracking-widest font-label-sm text-label-sm hover:bg-primary hover:text-surface-container-lowest transition-all duration-300 w-full md:w-auto", "border border-primary text-primary px-6 py-2 uppercase tracking-widest font-label-sm text-label-sm w-full md:w-auto")}
          <button class="flex items-center justify-center border border-primary text-primary px-6 py-2 uppercase tracking-widest font-label-sm text-label-sm hover:bg-primary hover:text-surface-container-lowest transition-all duration-300 w-full md:w-auto" data-product-open="${luxEscapeProductHtml(key)}" type="button">${labels.detail}</button>
        </div>
        <button type="button" class="lux-compare-toggle" data-product-compare="${luxEscapeProductHtml(key)}" aria-pressed="false">${lang === "zh" ? "加入对比" : "Add to Compare"}</button>
      </div>
    </article>`).join("");
  window.dispatchEvent(new Event('lux:product-rendered'));
}

function syncLuxProductBindings() {
  const products = window.LUXUREAT_PRODUCT_DATA?.products;
  if (!products) return;

  const fields = {
    title: (product) => product.title,
    desc: (product) => product.desc,
    eyebrow: (product) => product.eyebrow,
    price: luxProductPrice,
  };

  document.querySelectorAll("[data-product-bind]").forEach((root) => {
    const product = products[root.dataset.productBind];
    if (!product) return;

    root.querySelectorAll("[data-product-field]").forEach((node) => {
      const value = fields[node.dataset.productField]?.(product);
      if (value != null) node.textContent = value;
    });
  });
}
