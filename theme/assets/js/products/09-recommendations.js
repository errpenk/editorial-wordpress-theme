// A permalink needs the same public index as Compare, never a request per card.
let luxProductIndexRequest;
function luxLoadProductIndex(lang) {
  return luxProductIndexRequest ||= (async () => {
    let value = window.LUXUREAT_PRODUCT_DATA?.products;
    if (!value) {
      const endpoint = window.LUXUREAT_SHARED?.catalogEndpoint;
      if (!endpoint) throw new Error("Missing product index");
      const response = await fetch(`${endpoint}products`, { cache: "no-store" });
      if (!response.ok) throw new Error("Product index unavailable");
      value = (await response.json()).products;
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid product index");
    return Object.fromEntries(Object.entries(value).filter(([id, p]) =>
      typeof p?.id === "string" && /^[a-z0-9-]+$/.test(p.id) && id === `${lang}-${p.id}` && typeof p.title === "string" && luxProductUrl(p.url)));
  })().catch(error => { luxProductIndexRequest = null; throw error; });
}

function luxProductRecommendations(products, id, product, lang, labels) {
  // Prefer an explicit series. Unlabelled products use their brand or type within the category.
  const sameSeries = (item) => {
    if (product.series) return item.series === product.series;
    if (!product.category || product.category !== item.category) return false;
    if (product.brand) return item.brand === product.brand;
    return !product.typeKey || item.typeKey === product.typeKey;
  };
  const preferred = [], others = [];
  for (const [key, item] of Object.entries(products)) {
    if (key === id || key !== `${lang}-${item.id}`) continue;
    (sameSeries(item) ? preferred : others).push(item);
  }
  const shuffle = (items) => {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [items[i], items[j]] = [items[j], items[i]];
    }
    return items;
  };
  const recommendations = shuffle(preferred).concat(shuffle(others)).slice(0, 10);
  if (!recommendations.length) return "";
  return `<section class="lux-product-recent">
    <div class="lux-product-recent-inner">
    ${labels.recent ? `<h3>${luxEscapeProductHtml(labels.recent)}</h3>` : ""}
    <div class="lux-product-recent-grid">
      ${recommendations.map(item => {
        const link = `href="${luxEscapeProductHtml(item.url)}"`;
        return `<article class="lux-product-recent-card">
        <a class="lux-product-recent-media" ${link}>${item.thumbnail || item.image
          ? `<img loading="lazy" decoding="async" ${item.imageSrcset ? `srcset="${luxEscapeProductHtml(item.imageSrcset)}" sizes="auto, 240px"` : ""} src="${luxEscapeProductHtml(item.thumbnail || item.image)}" alt="${luxEscapeProductHtml(item.imageAlt ?? item.title)}">`
          : luxProductCardText(item)}</a>
        <strong><a ${link}>${luxEscapeProductHtml(item.title)}</a></strong>
        ${luxProductPrice(item) ? `<small${item.catalogOnly ? ' class="lux-product-price is-inquiry"' : ""}>${luxEscapeProductHtml(luxProductPrice(item))}</small>` : ""}
        <div class="lux-product-recent-actions">
          ${luxBuyButton(item, labels)}
          <a ${link}>${luxEscapeProductHtml(labels.detail)}</a>
        </div>
      </article>`;
      }).join("")}
    </div>
    <div class="lux-product-recent-nav">
      <button type="button" data-product-recent-scroll="-1" aria-label="${lang === "zh" ? "上一组推荐" : "Previous recommendations"}" disabled aria-disabled="true"><svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg></button>
      <button type="button" data-product-recent-scroll="1" aria-label="${lang === "zh" ? "下一组推荐" : "Next recommendations"}"><svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg></button>
    </div>
    <div class="lux-product-recent-pages">
      ${Array.from({ length: Math.ceil(recommendations.length / 2) }, (_, n) =>
        `<button type="button" data-recent-page="${n}" aria-label="${lang === "zh" ? "推荐商品，第" + (n + 1) + "组" : "Recommendations, group " + (n + 1)}"></button>`
      ).join("")}
    </div>
    </div>
  </section>`;
}

function luxBindRecentNav(detail) {
  // Native snapping uses the card edges. A viewport-sized scroll misses the
  // gaps and can snap backwards on the next gesture, especially in WebKit.
  const pageStarts = grid => {
    const starts = [0];
    const width = grid.clientWidth;
    const max = grid.scrollWidth - width;
    if (!width || max <= 1) return starts;
    const origin = grid.firstElementChild.offsetLeft;
    for (const card of grid.children) {
      const left = card.offsetLeft - origin;
      if (left + card.offsetWidth > starts.at(-1) + width + 1) {
        starts.push(Math.min(left, max));
        if (left >= max) break;
      }
    }
    return starts;
  };
  const syncRecentNav = () => {
    const grid = detail.querySelector(".lux-product-recent-grid");
    if (!grid) return;
    const starts = pageStarts(grid);
    const left = grid.scrollLeft;
    // A one-card swipe can land halfway between mobile groups. Ignore the
    // rounding of half-pixel edges when deciding which indicator to keep.
    const activePage = starts.reduce((best, x, n) => Math.abs(x - left) + 1 < Math.abs(starts[best] - left) ? n : best, 0);
    detail.querySelectorAll("[data-recent-page]").forEach((dot, n) => {
      const current = String(n === activePage);
      if (dot.getAttribute("aria-current") !== current) dot.setAttribute("aria-current", current);
    });
    detail.querySelectorAll("[data-product-recent-scroll]").forEach(button => {
      const disabled = starts.length === 1 || (Number(button.dataset.productRecentScroll) < 0 ? left <= 1 : left >= starts.at(-1) - 1);
      if (button.disabled !== disabled) {
        button.disabled = disabled;
        button.setAttribute("aria-disabled", String(disabled));
      }
    });
  };

  detail.addEventListener("click", event => {
    const control = event.target.closest("[data-recent-page], [data-product-recent-scroll]");
    if (!control || control.disabled) return;
    const grid = detail.querySelector(".lux-product-recent-grid");
    if (!grid) return;
    const starts = pageStarts(grid);
    const {recentPage, productRecentScroll} = control.dataset;
    const left = recentPage !== undefined ? starts[Number(recentPage)]
      : Number(productRecentScroll) < 0 ? starts.reverse().find(x => x < grid.scrollLeft - 1)
      : starts.find(x => x > grid.scrollLeft + 1);
    if (left !== undefined) grid.scrollTo({left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"});
  });
  return syncRecentNav;
}

function luxPageRecommendations(page, body, lang, labels) {
  const id = page.dataset.productSource;
  const article = body.querySelector(":scope > article");
  if (!id || !article) return;
  const slot = document.createElement("div");
  slot.setAttribute("role", "status");
  article.append(slot);
  const load = async () => {
    slot.textContent = lang === "zh" ? "正在加载推荐…" : "Loading recommendations…";
    try {
      const products = await luxLoadProductIndex(lang);
      const html = luxProductRecommendations(products, id, products[id] || {}, lang, labels);
      if (!html) { slot.remove(); return; }
      slot.insertAdjacentHTML("beforebegin", html);
      slot.remove();
      const sync = luxBindRecentNav(page);
      page.querySelector(".lux-product-recent-grid").addEventListener("scroll", sync, { passive: true });
      window.addEventListener("resize", sync);
      requestAnimationFrame(sync);
    } catch {
      const retry = document.createElement("button");
      retry.type = "button";
      retry.textContent = lang === "zh" ? "推荐加载失败，点击重试" : "Recommendations unavailable. Retry";
      retry.addEventListener("click", load, { once: true });
      slot.replaceChildren(retry);
    }
  };
  if (!("IntersectionObserver" in window)) return load();
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    load();
  }, { root: body, rootMargin: "900px 0px" });
  observer.observe(slot);
}
