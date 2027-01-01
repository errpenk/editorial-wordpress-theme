const luxEscapeCoreHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
document.addEventListener("change", (event) => {
  const select = event.target.closest('[data-product-format]');
  if (!select) return;
  const group = select.closest('[data-product-formats]');
  const option = select.selectedOptions[0];
  group.querySelector('[data-format-details]').textContent = option.dataset.details;
  const title = select.closest('article')?.querySelector('#lux-product-title, #lux-reader-title')?.textContent.trim() || '';
  const links = [select.closest('article')?.querySelector('.lux-product-purchase .lux-product-quote-link')].filter(Boolean);
  links.forEach((quote) => {
    const url = new URL(quote.href);
    url.search = '';
    const params = new URLSearchParams(url.hash.slice(1));
    params.set('product', `${quote.dataset.productQuote || title} · ${option.textContent.trim()}`);
    params.set('format', option.textContent.trim());
    params.delete('inquiry');
    url.hash = 'inquiry&' + params.toString();
    quote.href = url.href;
  });
});

const luxIsMobile = matchMedia("(max-width: 640px)").matches;
const luxSaveData = navigator.connection?.saveData || /(^|-)2g$/.test(navigator.connection?.effectiveType || "");
// A prefetched public response is used once, within thirty seconds, never across pages.
const luxNearbyImagePending = () => [...document.images].some(image => {
  const rect = image.getBoundingClientRect();
  return !image.complete && image.getAttribute('src') && rect.width > 0 && rect.bottom > -100 && rect.top < innerHeight + 350;
});
const luxContentPrefetch = window.luxEntryPrefetch instanceof Map ? window.luxEntryPrefetch : new Map();
delete window.luxEntryPrefetch;
window.luxFetchContent = (url, options = {}) => {
  const key = String(url);
  const entry = luxContentPrefetch.get(key);
  luxContentPrefetch.delete(key);
  if (!entry || entry.expires <= Date.now()) return window.luxFetchProduct(url, options);
  // A click can consume a warm-up before its failure has evicted the cache entry.
  return entry.request.then(response => !response || response.status >= 500 ? window.luxFetchProduct(url, options) : response);
};
const luxPrefetchContent = (url) => {
  if (luxSaveData || !url || luxContentPrefetch.has(url)) return;
  const request = fetch(url, {cache: "no-store", priority: "low"}).catch(() => null);
  const entry = {request, expires: Date.now() + 30000};
  luxContentPrefetch.set(url, entry);
  request.then(response => { if (!response?.ok && luxContentPrefetch.get(url) === entry) luxContentPrefetch.delete(url); });
  setTimeout(() => { if (luxContentPrefetch.get(url) === entry) luxContentPrefetch.delete(url); }, 30000);
};
// Read product bodies only when opened. A grid can otherwise issue many PHP
// requests while the visitor is still scrolling past unopened products.
window.luxFetchProduct = async (url, options) => {
  const delays = [350, 1000];
  for (let attempt = 0; ; attempt++) {
    options.signal?.throwIfAborted();
    const response = await fetch(url, options);
    if (response.status !== 500 || attempt === delays.length) return response;
    await new Promise(resolve => setTimeout(resolve, delays[attempt]));
  }
};
// The native welcome loses [open] just before its close event. Keep it as
// the gate until that handler removes it and opens any automatic guide.
const luxFirstVisitDialog = page => document.querySelector(`${page} > dialog.lux-welcome`) ||
  document.querySelector(`${page} > #purchase-tab[data-auto-at-top]`)?.shadowRoot?.querySelector('#purchase[open]');
const luxContentTriggerSelector = '[data-reader-open], [data-reader-related], [data-event-open], [data-news-open]';
const luxContentTriggerUrl = (trigger) => {
  if (!trigger || !window.LUXUREAT_WP_CONTENT) return '';
  const data = trigger.dataset;
  const id = data.newsOpen || data.eventOpen || data.readerOpen || data.readerRelated;
  if (!/^[a-z0-9-]+$/.test(id || '')) return '';
  const kind = data.newsOpen ? 'news' : data.eventOpen ? 'event' : /-academy-/.test(id) ? 'blog' : /-recipe-/.test(id) ? 'recipe' : 'story';
  // Full document navigation cannot use the in-memory JSON cache.
  if (window.luxTextPageHref && kind !== 'story' && kind !== 'event') return '';
  const lang = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  return `${window.LUXUREAT_WP_CONTENT}${kind}/${lang}/${id}`;
};
['pointerover', 'focusin', 'touchstart'].forEach(type => document.addEventListener(type, event => {
  luxPrefetchContent(luxContentTriggerUrl(event.target.closest?.(luxContentTriggerSelector)));
}, {passive: true}));
if (!luxSaveData && 'IntersectionObserver' in window) {
  let active = 0;
  const queue = new Map();
  const drain = () => {
    if (active >= (luxIsMobile ? 1 : 2) || !queue.size) return;
    if (luxIsMobile && luxNearbyImagePending()) return;
    const [url, trigger] = queue.entries().next().value;
    queue.delete(url);
    const rect = trigger.getBoundingClientRect();
    if (!trigger.isConnected || rect.bottom < -350 || rect.top > innerHeight + 350) { drain(); return; }
    active++;
    luxPrefetchContent(url);
    Promise.resolve(luxContentPrefetch.get(url)?.request).finally(() => { active--; drain(); });
    drain();
  };
  if (luxIsMobile) ['load', 'error'].forEach(type => document.addEventListener(type, event => {
    if (event.target.tagName === 'IMG') drain();
  }, true));
  const observer = new IntersectionObserver(entries => {
    entries.forEach(({target, isIntersecting}) => {
      const url = luxContentTriggerUrl(target);
      if (!url) return;
      if (isIntersecting) { queue.set(url, target); observer.unobserve(target); }
      else queue.delete(url);
    });
    drain();
  }, {rootMargin: '350px'});
  const observe = (root) => {
    if (root.matches?.(luxContentTriggerSelector)) observer.observe(root);
    root.querySelectorAll(luxContentTriggerSelector).forEach(trigger => observer.observe(trigger));
  };
  const start = () => {
    observe(document);
    new MutationObserver(records => records.forEach(({addedNodes}) => addedNodes.forEach(node => {
      if (node instanceof Element) observe(node);
    }))).observe(document.body, {childList:true, subtree:true});
  };
  const afterLoad = () => {
    // Background requests for unopened articles must not compete with the
    // first visit photo. Re-scan on close, including any newly inserted cards.
    const dialog = luxFirstVisitDialog('body.lux-academy-page');
    if (dialog) dialog.addEventListener('close', afterLoad, {once:true});
    else start();
  };
  if (document.readyState === 'complete') afterLoad();
  else addEventListener('load', afterLoad, {once:true});
}

const luxCoreUrl = new URL(document.currentScript.src);
// Load product art direction only for a catalogue, a product or a search.
function luxLoadProductCovers() {
  if (document.querySelector("script[data-product-covers]")) return;
  const url = new URL("product-covers.js",luxCoreUrl);
  url.search = luxCoreUrl.search;
  const script = document.createElement("script");
  script.dataset.productCovers = "";
  script.src = url.href;
  script.addEventListener("error", () => script.remove(), {once:true});
  document.head.append(script);
}
if (document.querySelector("[data-caviar-grid], [data-product-page-reader], .lux-product-catalog")) {
  luxLoadProductCovers();
} else {
  document.querySelector(".lux-global-search-trigger")?.addEventListener("click",luxLoadProductCovers);
}
const luxImageSource = (source, thumbnail = false) => {
  if ((!luxIsMobile && !luxSaveData && !thumbnail) || !source) return source;
  try {
    const url = new URL(source, document.baseURI);
    const marker = url.pathname.indexOf("/assets/");
    const variant = marker < 0 ? null : window.LUXUREAT_IMAGE_VARIANTS?.[url.pathname.slice(marker + 8)];
    if (!variant) return source;
    const mobile = new URL(`../${variant}`, luxCoreUrl);
    mobile.search = url.search;
    return mobile.href;
  } catch { return source; }
};
window.luxImageSource = luxImageSource;
window.luxResponsiveData = (value) => {
  if (typeof value === "string") return luxImageSource(value);
  if (Array.isArray(value)) return value.map(window.luxResponsiveData);
  if (value && typeof value === "object") {
    Object.entries(value).forEach(([key, item]) => { value[key] = window.luxResponsiveData(item); });
  }
  return value;
};

const luxDelayedAnalytics = document.querySelectorAll("template[data-lux-analytics-scripts]");
const luxCookieConsentKey = "luxureat_cookie_consent";
const luxCookieConsentLifetime = 180 * 24 * 60 * 60;
const luxValidCookieConsents = new Set(["analytics", "necessary"]);
const luxSetCookieConsent = (value) => {
  if (!luxValidCookieConsents.has(value)) return;
  const record = JSON.stringify({ value, expires: Date.now() + luxCookieConsentLifetime * 1000 });
  try { localStorage.setItem(luxCookieConsentKey, record); } catch { /* Storage may be disabled. */ }
  document.cookie = `${luxCookieConsentKey}=${encodeURIComponent(record)}; Max-Age=${luxCookieConsentLifetime}; Path=/; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
  document.documentElement.dataset.luxCookieConsent = value;
};
const luxGetCookieConsent = () => {
  const values = [];
  try { values.push(localStorage.getItem(luxCookieConsentKey)); } catch { /* Storage may be disabled. */ }
  values.push(document.cookie.split(/;\s*/).find((item) => item.startsWith(`${luxCookieConsentKey}=`))?.slice(luxCookieConsentKey.length + 1));
  for (const raw of values) {
    if (luxValidCookieConsents.has(raw)) { luxSetCookieConsent(raw); return raw; }
    try {
      const record = JSON.parse(decodeURIComponent(raw));
      if (luxValidCookieConsents.has(record?.value) && Number.isFinite(record.expires) && record.expires > Date.now()) return record.value;
    } catch { /* Ignore malformed or unavailable storage. */ }
  }
  return null;
};
document.documentElement.dataset.luxCookieConsent = luxGetCookieConsent() || "unset";
// The homepage also runs this block before parsing the hero. Use the same
// expiry rules and WordPress markup in both paths, including cached pages.
function luxMountConsentBanner(early = false) {
  const isEn = document.documentElement.lang.toLowerCase().startsWith("en");
  const label = isEn ? "Cookie preferences" : "Cookie 设置";
  const banner = document.createElement("section");
  banner.className = "lux-cookie-banner";
  banner.setAttribute("role", "region");
  banner.setAttribute("aria-label", label);
  banner.hidden = document.documentElement.dataset.luxCookieConsent !== "unset";
  // Keep the live banner out of the tab order until its handlers are ready.
  if (early) banner.style.visibility = "hidden";
  const template = document.createElement("template");
  template.innerHTML = window.LUXUREAT_SHARED?.cookieHtml || "";
  // The logo is hidden at phone widths. Avoid downloading the full PNG.
  template.content.querySelectorAll("img").forEach(image => { image.loading = "lazy"; });
  banner.append(template.content);
  document.body.appendChild(banner);

  if (early && !banner.hidden && matchMedia("(max-width: 480px)").matches) {
    // At this point only the masthead and the banner have been parsed.
    // Seed short screens before the first frame, then track wrapping and zoom.
    document.body.style.setProperty("--lux-cookie-height", banner.offsetHeight + "px");
  }
  if (window.ResizeObserver) {
    new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize?.[0]?.blockSize ?? banner.offsetHeight;
      document.body.style.setProperty("--lux-cookie-height", Math.round(height) + "px");
    }).observe(banner, { box: "border-box" });
  }
  return banner;
}
let luxAnalyticsLoaded = false;
const loadAnalytics = () => {
  if (!luxDelayedAnalytics.length || luxAnalyticsLoaded || luxGetCookieConsent() !== "analytics") return;
  luxAnalyticsLoaded = true;
  const scripts = Array.from(luxDelayedAnalytics).flatMap(template => [...template.content.querySelectorAll("script")]);
  for (const source of scripts) {
    const script = document.createElement("script");
    for (const attribute of source.attributes) script.setAttribute(attribute.name, attribute.value);
    script.textContent = source.textContent;
    document.head.appendChild(script);
  }
  // Some Google tag integrations supply only the loader, without a queue or config.
  if (typeof window.gtag !== "function") {
    const source = scripts.find(tag => tag.src && new URL(tag.src).pathname === "/gtag/js");
    const id = source && new URL(source.src).searchParams.get("id");
    if (id && /^(?:G|GT|AW)-[A-Z0-9]+$/.test(id)) {
      window.dataLayer ||= [];
      window.gtag = function () { window.dataLayer.push(arguments); };
      window.gtag("js", new Date());
      window.gtag("config", id, {page_location: location.origin + location.pathname});
    }
  }
};
window.luxTrack = (eventName, params = {}) => {
  if (luxGetCookieConsent() !== "analytics") return;
  try {
    loadAnalytics();
    if (typeof window.gtag === "function") window.gtag("event", eventName, params);
    else if (Array.isArray(window.dataLayer)) window.dataLayer.push({ event: eventName, ...params });
  } catch { /* Analytics must not interrupt navigation or enquiry submission. */ }
};
// Only keep coarse source categories in the consenting tab. Hand off a product
// only to the next matching form, never to an unrelated later page.
const luxInquiryAttribution = (() => {
  const key = "lux_inquiry_visit_v1";
  const sources = new Set(["baidu", "google", "wechat", "wechat_browser", "other_campaign", "other_referral", "direct_unknown"]);
  const placements = new Set(["product_page", "product_dialog", "related_products", "contact_page", "content", "navigation", "footer", "page"]);
  const productKey = (id) => typeof id === "string" && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(id) && !/^\d{7,}$/.test(id) ? id : "";
  const fromProduct = (path) => productKey(path?.match(/^\/(?:en\/)?product\/([^/]+)\/?$/)?.[1]);
  const path = location.pathname;
  let visit;
  const clear = () => {
    visit = null;
    try { sessionStorage.removeItem(key); } catch { /* Storage is optional. */ }
  };
  const save = (next) => {
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep this page usable. */ }
  };
  const resolve = () => {
    if (luxGetCookieConsent() !== "analytics") { clear(); return null; }
    const now = Date.now();
    if (visit && now - visit.time < 1800000) return visit;
    let previous, ref;
    try { previous = JSON.parse(sessionStorage.getItem(key)); } catch { /* No session data. */ }
    if (!previous || !sources.has(previous.source) || !(now >= previous.time && now - previous.time < 1800000)) previous = null;
    try { ref = new URL(document.referrer); } catch { /* Referrer unavailable. */ }
    const internal = ref?.origin === location.origin;
    const tag = new URLSearchParams(location.search).get("utm_source")?.trim().toLowerCase();
    const host = ref?.hostname || "";
    let source;
    if (tag) {
      source = /^(wechat|weixin|wx|weixin\.qq\.com|mp\.weixin\.qq\.com)$/.test(tag) ? "wechat"
        : /^(baidu|baidu\.com)$/.test(tag) ? "baidu"
        : /^(google|google\.com)$/.test(tag) ? "google" : "other_campaign";
    } else if (ref && !internal) {
      source = /(^|\.)baidu\.com$/.test(host) ? "baidu"
        : /(^|\.)google\.(?:com|[a-z]{2}|com?\.[a-z]{2})$/.test(host) ? "google"
        : /(^|\.)(weixin\.qq\.com|wechat\.com)$/.test(host) ? "wechat" : "other_referral";
    } else {
      source = previous?.source || (/MicroMessenger/i.test(window.navigator?.userAgent || "") ? "wechat_browser" : "direct_unknown");
    }
    visit = {source, time: now};
    const next = previous?.next;
    if (!tag && (!ref || internal) && next?.path === path && now - previous.time < 120000) {
      if (placements.has(next.placement)) visit.placement = next.placement;
      visit.product = productKey(next.product);
    }
    if (!visit.product && internal) visit.product = fromProduct(ref.pathname);
    save({source, time: now});
    return visit;
  };
  const current = () => {
    const v = resolve();
    if (!v) return {};
    return {inquiry_source: v.source, ...(v.product && {inquiry_product: v.product}), ...(v.placement && {cta_location: v.placement})};
  };
  const click = (link, url, placement) => {
    const v = resolve();
    if (!v) return {};
    const product = productKey(link.closest("[data-inquiry-product]")?.dataset.inquiryProduct)
      || fromProduct(path) || (link.matches(".lux-contact-b2b-cta") ? v.product : "");
    const params = {inquiry_source: v.source, ...(product && {inquiry_product: product})};
    if (url.pathname === path) {
      v.placement = placement;
      if (product) v.product = product;
    } else {
      save({source: v.source, time: Date.now(), next: {path: url.pathname, placement, product}});
    }
    return params;
  };
  resolve();
  const wechat = (id, placement) => {
    const visit = resolve();
    if (!visit) return {};
    const product = productKey(id) || fromProduct(path) || visit.product;
    return {inquiry_source: visit.source, cta_location: placement, page_language: document.documentElement.lang.startsWith("zh") ? "zh" : "en",
      ...(product && {inquiry_product: product})};
  };
  return {current, click, clear, wechat};
})();
window.luxInquiryContext = luxInquiryAttribution.current;
window.luxQuoteContext = (hash = location.hash) => {
  const params = new URLSearchParams(hash.slice(1));
  const sku = params.get("sku") || "";
  const format = (params.get("format") || "").trim();
  return {
    product_sku: /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(sku) && !/^\d{7,}$/.test(sku) ? sku : "",
    // Never pass arbitrary fragment text or catalogue placeholders to GA.
    product_format: /^(?:\d{1,3}\s*[x×]\s*)?\d{1,5}(?:[.,]\d{1,3})?\s*(?:mg|kg|g|ml|l|oz|克|千克|公斤|毫升|升)$/i.test(format) ? format : "",
  };
};
// Observe intent before the editorial reader handles internal navigation.
document.addEventListener("click", (event) => {
  if (event.defaultPrevented || !event.isTrusted) return;
  const link = event.target.closest?.("a[href]");
  if (!link || link.hasAttribute("download") || link.closest("#wpadminbar, [hreflang], .lux-language-switch")) return;
  let url;
  try { url = new URL(link.href, location.origin); } catch { return; }
  if (url.origin !== location.origin) return;
  const path = url.pathname.replace(/^\/en\//, "/").replace(/\/$/, "");
  const quote = path === "/cooperation" && /^#inquiry(?:&|$)/.test(url.hash);
  const contact = path === "/contact" && (/^#(?:brand-consultation|product=)/.test(url.hash)
    || (!url.hash && !/^\/(?:en\/)?contact\/?$/.test(location.pathname)));
  if (!quote && !contact) return;
  const marked = link.dataset.quoteLocation;
  const placement = ["product_page", "product_dialog", "related_products"].includes(marked) ? marked
    : link.matches(".lux-contact-b2b-cta") ? "contact_page"
    : link.matches(".lux-context-link") ? "content"
    : link.closest("footer, .lux-footer") ? "footer"
    : link.closest("header, nav, .lux-header") ? "navigation" : "page";
  window.luxTrack(quote ? "quote_click" : "contact_click", {
    ...luxInquiryAttribution.click(link, url, placement),
    ...(quote ? window.luxQuoteContext(url.hash) : {}),
    inquiry_form: quote ? "b2b_quote" : "contact",
    cta_location: placement,
    page_language: document.documentElement.lang.startsWith("zh") ? "zh" : "en",
  });
}, {capture: true});
document.addEventListener("click", (event) => {
  const cta = event.target.closest?.("[data-lux-cta]");
  if (!cta) return;
  const params = {
    content_type: cta.dataset.luxCtaType || "content",
    item_id: cta.dataset.luxCtaId || "",
    link_url: cta.href || "",
    cta_location: cta.dataset.luxCtaLocation || "",
  };
  window.luxTrack("select_content", params);
  window.luxTrack("cta_click", params);
});
if (luxDelayedAnalytics.length) {
  const scheduleAnalytics = () => { if (!luxSaveData) setTimeout(loadAnalytics, luxIsMobile ? 15000 : 1000); };
  if (luxGetCookieConsent() === "analytics") {
    if (document.readyState === "complete") scheduleAnalytics();
    else addEventListener("load", scheduleAnalytics, { once: true });
    addEventListener("pointerdown", loadAnalytics, { once: true, passive: true });
    addEventListener("keydown", loadAnalytics, { once: true });
  }
}

const luxCloseIcon = '<svg aria-hidden="true" focusable="false" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"/></svg>';
const luxCopyIcon = `<svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>`;
const luxCopyTimers = new WeakMap();
async function luxCopyText(button, status, value, failure) {
  if (!value || button.disabled) return false;
  clearTimeout(luxCopyTimers.get(status));
  status.textContent = "";
  button.disabled = true;
  try {
    try {
      await navigator.clipboard.writeText(value);
    } catch (error) {
      if (!document.execCommand) throw error;
      const field = document.createElement("textarea");
      field.value = value;
      field.style.cssText = "position:fixed;top:0;opacity:0";
      // A modal makes the rest of the document inert, including off-screen copy fields.
      (button.closest?.("dialog[open]") || document.body).appendChild(field);
      try {
        field.select();
        if (!document.execCommand("copy")) throw error;
      } finally {
        field.remove();
        button.focus({ preventScroll: true });
      }
    }
    status.textContent = document.documentElement.lang.startsWith("zh") ? "已复制" : "Copied";
    luxCopyTimers.set(status, setTimeout(() => { status.textContent = ""; }, 2000));
    return true;
  } catch {
    status.textContent = failure;
    return false;
  } finally {
    button.disabled = false;
  }
}

// Enhance only WeChat contact blocks published by WordPress, never reader-share QR codes.
const luxWeChat = (() => {
  const zh = document.documentElement.lang.startsWith("zh");
  const button = (label, className) => {
    const node = document.createElement("button");
    node.type = "button";
    node.className = className;
    node.textContent = label;
    return node;
  };
  const measure = (event, placement, block) => {
    const product = block.closest("[data-inquiry-product]")?.dataset.inquiryProduct;
    window.luxTrack(event, luxInquiryAttribution.wechat(product, placement));
  };
  const enhance = (block, placement) => {
    const id = block.querySelector(".lux-wechat-copy b, .lux-footer-wechat-id-value");
    const qr = block.querySelector("img");
    if (block.querySelector(".lux-wx-copy, .lux-wx-zoom")) return;
    if (id?.textContent.trim()) {
      const row = document.createElement("span");
      row.className = "lux-wx-id";
      const copy = button("", "lux-wx-copy");
      copy.title = zh ? "复制微信号" : "Copy WeChat ID";
      copy.setAttribute("aria-label", copy.title);
      copy.innerHTML = luxCopyIcon;
      const status = document.createElement("small");
      status.className = "lux-wx-status";
      status.setAttribute("role", "status");
      copy.addEventListener("click", async () => {
        const failure = zh ? "请长按微信号或选中文字复制" : "Select or press and hold the ID to copy it.";
        if (await luxCopyText(copy, status, id.textContent.trim(), failure)) measure("wechat_id_copy", placement, block);
      });
      id.before(row);
      row.append(id, copy, status);
    }
    if (qr && !qr.closest("button, a") && !qr.classList.contains("lux-footer-qr")) {
      const zoom = button("", "lux-wx-zoom");
      const update = (large) => {
        block.classList.toggle("lux-wx-large", large);
        zoom.setAttribute("aria-expanded", String(large));
        zoom.setAttribute("aria-label", large ? (zh ? "收起二维码" : "Reduce QR code") : (zh ? "放大二维码" : "Enlarge QR code"));
      };
      update(false);
      qr.before(zoom);
      zoom.append(qr);
      zoom.addEventListener("click", () => {
        const large = zoom.getAttribute("aria-expanded") !== "true";
        update(large);
        if (large) measure("wechat_qr_expand", placement, block);
      });
    }
  };
  const init = () => {
    document.querySelectorAll(".lux-product-wechat").forEach(block =>
      enhance(block, block.closest("[data-inquiry-product]") ? "product_dialog" : "product_page"));
    document.querySelectorAll(".lux-quote-wechat").forEach(block => enhance(block, "quote_page"));
  };
  init();
  window.addEventListener("lux:product-rendered", init);
  const contact = document.querySelector("#brand-consultation [data-contact-form]:not(.lux-quote-form)");
  const contactLabel = window.LUXUREAT_SHARED?.copy?.["guide-wechat"];
  if (contact && contactLabel && document.querySelector('[data-footer-modal="wechat"]')) {
    const show = button(contactLabel, "lux-wx-action lux-wx-contact");
    // Keep the arrow in the same line style as the phone and email icons on mobile.
    show.insertAdjacentHTML("beforeend", '<svg class="lux-lucide shrink-0" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M7 17 17 7M7 7h10v10"/></svg>');
    show.dataset.footerModal = "wechat";
    show.setAttribute("aria-haspopup", "dialog");
    contact.before(show);
  }
  return { opened(body, trigger) {
    const placement = trigger?.classList.contains("lux-wx-contact") ? "contact_page" : "footer";
    if (!body.querySelector(".lux-footer-wechat-id-value, .lux-footer-qr")) return;
    enhance(body, placement);
    measure("wechat_contact_open", placement, body);
  }};
})();

const luxEngagementUrl = new URL("engagement.js", luxCoreUrl);
luxEngagementUrl.searchParams.set("v", "wechat-contact1");
luxEngagementUrl.search = luxCoreUrl.search;
let luxEngagementLoading;
const loadLuxEngagement = () => luxEngagementLoading ||= new Promise((resolve) => {
  const script = document.createElement("script");
  script.src = luxEngagementUrl;
  script.onload = () => resolve(true);
  script.onerror = () => resolve(false);
  document.body.appendChild(script);
});
const luxEngagementSelector = "[data-footer-modal],[data-newsletter-form]";
["pointerover", "focusin"].forEach((type) => document.addEventListener(type, (event) => {
  if (event.target.closest?.(luxEngagementSelector)) loadLuxEngagement();
}, { passive: true }));
document.addEventListener("click", (event) => {
  const trigger = event.target.closest?.("[data-footer-modal]");
  if (!trigger || window.LuxEngagementReady) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  loadLuxEngagement().then((ready) => { if (ready) trigger.click(); });
}, true);
document.addEventListener("submit", (event) => {
  if (!event.target.matches("[data-newsletter-form]") || window.LuxEngagementReady) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const form = event.target;
  loadLuxEngagement().then((ready) => { if (ready) form.requestSubmit(); });
}, true);
// The welcome may already be visible. Only enable actions that need the
// delegated listeners above once they can be handled without a native submit.
document.querySelectorAll(".lux-welcome [data-welcome-pending]").forEach(control => {
  control.disabled = false;
  control.removeAttribute("data-welcome-pending");
});
(() => {
  const banner = document.querySelector("body > .lux-cookie-banner") || luxMountConsentBanner();
  document.addEventListener("click", (event) => {
    const choice = event.target.closest("[data-cookie-choice]")?.dataset.cookieChoice;
    if (!choice) return;
    luxSetCookieConsent(choice);
    banner.hidden = true;
    if (choice === "analytics") {
      luxInquiryAttribution.current();
      loadAnalytics();
    } else {
      luxInquiryAttribution.clear();
      if (luxAnalyticsLoaded) location.reload();
    }
  });
  banner.hidden = Boolean(luxGetCookieConsent());
  banner.style.removeProperty("visibility");
})();

// Do not measure, clone or prefetch sections while they are offscreen and
// inert behind the phone dialog. Resume on close or a switch to wide layout.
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
    element.style.setProperty("--lux-home-bg", `url("${new URL(luxImageSource(source), document.baseURI).href}")`);
    delete element.dataset.luxHomeBg;
    return;
  }
  const source = luxBackgroundSource(element, 'luxBg');
  element.style.backgroundImage = `url("${luxImageSource(source, element.getBoundingClientRect().width <= 720)}")`;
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

window.luxReaderLoadError = (trigger) => {
  if (trigger.nextElementSibling?.classList.contains('lux-reader-load-error')) return;
  const message = document.createElement('span');
  message.className = 'lux-reader-load-error';
  message.setAttribute('role', 'alert');
  message.textContent = document.documentElement.lang.startsWith('zh') ? '加载失败，请再次点击重试。' : 'Unable to load. Please click again to retry.';
  trigger.after(message);
};

const luxDeferredScripts = document.querySelector("[data-lux-deferred-scripts]");
if (luxDeferredScripts && !window.LUXUREAT_WP_CONTENT) {
  const coreUrl = new URL(document.currentScript.src);
  const deferredUrl = (path) => {
    const url = new URL(path, coreUrl);
    url.search = coreUrl.search;
    return url.href;
  };
  const loadCatalog = async (kind) => {
    const endpoint = window.LUXUREAT_SHARED?.catalogEndpoint;
    if (!endpoint) throw new Error("Missing WordPress catalog endpoint");
    const response = await fetch(`${endpoint}${kind}`, {cache: "no-store", credentials: "same-origin"});
    if (!response.ok) throw new Error("WordPress catalog unavailable");
    const value = await response.json();
    const [globalName, field] = {products: ["LUXUREAT_PRODUCT_DATA", "products"], journal: ["LUXUREAT_ARTICLE_DATA", "articles"], events: ["LUXUREAT_EVENT_DATA", "events"]}[kind];
    if (!value || typeof value !== "object" || !value[field] || typeof value[field] !== "object" || Array.isArray(value[field]) !== (kind === "events")) throw new Error("Invalid WordPress catalog");
    window[globalName] = value;
  };
  const runtimes = ["journal.js", "products.js"].map(deferredUrl);
  let loaded = false;
  let loading;
  let eventLoading;
  const scriptRequests = new Map();
  const loadScript = (src) => {
    if (scriptRequests.has(src)) return scriptRequests.get(src);
    const request = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.onload = resolve;
      script.onerror = (error) => { scriptRequests.delete(src); reject(error); };
      document.body.append(script);
    });
    scriptRequests.set(src, request);
    return request;
  };
  const loadHomeEvents = () => eventLoading ||= loadCatalog("events")
    .then(() => loadScript(deferredUrl("event-utils.js")))
    .catch((error) => { eventLoading = null; throw error; });
  const loadDeferredScripts = () => {
    if (loading) return loading;
    loading = Promise.all([loadHomeEvents(), loadCatalog("products"), loadCatalog("journal")])
      .then(() => loadScript(deferredUrl("reader-share.js")))
      .then(() => Promise.all(runtimes.map(loadScript)))
      .then(() => loadScript(deferredUrl("product-compare.js")))
      .then(() => {
        loaded = true;
        return true;
      })
      .catch(() => { loading = null; return false; });
    return loading;
  };
  if (!luxSaveData && "IntersectionObserver" in window) {
    const readerObserver = new IntersectionObserver((entries, observer) => {
      if (!entries.some(({ isIntersecting }) => isIntersecting)) return;
      observer.disconnect();
      loadDeferredScripts();
    }, { rootMargin: "600px" });
    document.querySelectorAll("[data-reader-open]").forEach((trigger) => readerObserver.observe(trigger));
  }
  document.addEventListener("click", (event) => {
    const trigger = event.target.closest?.("[data-reader-open]");
    if (!trigger || loaded) return;
    if (trigger.nextElementSibling?.classList.contains("lux-reader-load-error")) trigger.nextElementSibling.remove();
    event.preventDefault();
    event.stopImmediatePropagation();
    loadDeferredScripts()?.then((ready) => {
      if (ready) trigger.click();
      else window.luxReaderLoadError(trigger);
    });
  }, true);
}

document.querySelectorAll("#selected-products > .grid > .group").forEach((card) => {
  const productLink = card.querySelector("[data-product-open], [data-series-link]");
  if (!productLink) return;
  card.setAttribute("role", "link");
  card.tabIndex = 0;
  card.addEventListener("click", (event) => {
    if (event.target.closest("a, button")) return;
    productLink.click();
  });
  card.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    productLink.click();
  });
});

document.querySelectorAll("[data-content-search]").forEach((input) => {
  const items = [...document.querySelectorAll(input.dataset.contentSearch || "")];
  input.addEventListener("input", () => {
    const term = input.value.trim().toLocaleLowerCase(document.documentElement.lang || "en");
    items.forEach((item) => {
      item.hidden = Boolean(term) && !item.textContent.toLocaleLowerCase(document.documentElement.lang || "en").includes(term);
    });
  });
});

const loadLuxVideoPoster = (video) => {
  if (!video.dataset.luxPoster) return;
  video.poster = luxBackgroundSource(video, 'luxPoster');
  delete video.dataset.luxPoster;
};
const luxProjectFilm = ".lux-home-project-banner > video";
const luxProjectVisibility = .55;
const luxPosterObserver = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
  entries.filter(entry => entry.isIntersecting).forEach(({target}) => {
    loadLuxVideoPoster(target);
    if (target.matches(luxProjectFilm)) {
      // Warm only the matching file on approach. Playback still waits for visibility.
      if (!luxSaveData && target.offsetHeight && target.offsetWidth) {
        target.preload = 'auto';
        loadLuxVideo(target);
      }
    } else if (!target.getAttribute('poster') && (!luxIsMobile || !luxNearbyImagePending())) {
      target.preload = 'metadata';
      loadLuxVideo(target);
    }
    observer.unobserve(target);
  });
}, {rootMargin:"800px 0px"}) : null;

const prepareLuxVideo = (video) => {
  video.controls = false;
  video.removeAttribute("controls");
  // Scripted playback avoids iOS adding a low-power autoplay control over decorative videos.
  video.dataset.luxAutoplay = "";
  video.autoplay = false;
  video.removeAttribute("autoplay");
  video.muted = true;
  video.defaultMuted = true;
  video.playsInline = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("webkit-playsinline", "");
  video.disablePictureInPicture = true;
  video.disableRemotePlayback = true;
  video.setAttribute("x-webkit-airplay", "deny");
  video.setAttribute("controlslist", "nodownload nofullscreen noremoteplayback");
};
const startLuxVideo = (video) => {
  if (!video.isConnected || video.dataset.userPaused || video.dataset.luxVideoVisible !== "true") return;
  prepareLuxVideo(video);
  if (video.dataset.luxPlayPending) return;
  video.dataset.luxPlayPending = "true";
  Promise.resolve(video.play()).then(() => {
    delete video.dataset.luxPlayPending;
    delete video.dataset.luxPlayBlocked;
  }).catch(() => {
    delete video.dataset.luxPlayPending;
    video.dataset.luxPlayBlocked = "true";
  });
};
const luxVideoObserver = "IntersectionObserver" in window
  ? new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting, intersectionRatio, boundingClientRect }) => {
    if (isIntersecting) {
      if (target.dataset.luxVideoVisible) return;
      // A sliver of the campaign can sit below the hero on first paint.
      // Zero-area intersections also report a ratio of one in some layouts.
      if (target.matches(luxProjectFilm) && !(intersectionRatio >= luxProjectVisibility &&
          boundingClientRect.width && boundingClientRect.height)) return;
      target.dataset.luxVideoVisible = "true";
      loadLuxVideoPoster(target);
      loadLuxVideo(target);
      target.preload = "auto";
      startLuxVideo(target);
    } else if (target.dataset.luxVideoVisible) {
      delete target.dataset.luxVideoVisible;
      target.pause();
    }
  }), { threshold: [.01, luxProjectVisibility] })
  : null;
const loadLuxVideo = (video) => {
  const sources = [...video.querySelectorAll("source[data-src]")];
  const hero = video.matches(".lux-hero-video");
  const variants = hero || video.matches(luxProjectFilm) || video.matches("video.lux-about-program-media");
  if (variants && !video.dataset.src && sources.length > 1 && sources.some(source => source.media)) {
    const selected = sources.find(source => !source.media || matchMedia(source.media).matches);
    if (!selected) return;
    // Only the hero uses a second file on codec failure. Other responsive
    // films keep the poster so a phone never downloads the desktop file.
    const fallback = sources.find(source => !source.media)?.dataset.src;
    if (hero && selected.media && fallback && fallback !== selected.dataset.src) {
      video.addEventListener("error", () => {
        if (!video.isConnected || video.error?.code !== 4) return;
        video.src = fallback;
        video.load();
      }, {once:true});
    }
    video.src = selected.dataset.src;
    sources.forEach(source => { delete source.dataset.src; });
    video.load();
    return;
  }
  let changed = false;
  [video, ...sources].forEach((source) => {
    if (!source.dataset.src) return;
    source.src = source.dataset.src;
    delete source.dataset.src;
    changed = true;
  });
  if (changed) video.load();
};
const prepareLuxProjectFilm = (video) => {
  loadLuxVideoPoster(video);
  if (!video.poster) return;
  // WebKit can clear the native poster as soon as play() starts buffering.
  // Keep the same WordPress image behind the video until a frame is painted.
  video.parentElement.style.backgroundImage = `url("${video.poster}")`;
  const reveal = () => {
    if (!video.error) video.dataset.luxFrameReady = "";
  };
  video.addEventListener("playing", () => {
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else requestAnimationFrame(reveal);
  }, { once: true });
  video.addEventListener("error", () => { delete video.dataset.luxFrameReady; });
};
const initLuxVideo = (video) => {
  if (video.dataset.luxVideoReady) return;
  video.dataset.luxVideoReady = "true";
  prepareLuxVideo(video);
  // A modal first visit shows the poster behind the backdrop. Start the
  // actual hero only on dismissal. Do not warm a second, hidden video.
  const hero = video.matches(".lux-hero-video");
  const project = !hero && video.matches(luxProjectFilm);
  const welcome = (hero || project) && luxFirstVisitDialog("body");
  if (welcome) {
    welcome.addEventListener("close", () => {
      if (!video.isConnected) return;
      delete video.dataset.luxVideoReady;
      initLuxVideo(video);
    }, {once:true});
    return;
  }
  if (project) prepareLuxProjectFilm(video);
  if (luxPosterObserver) luxPosterObserver.observe(video);
  else loadLuxVideoPoster(video);
  if (project && !luxVideoObserver) return; // Static poster without viewport detection.
  video.addEventListener("loadeddata", () => startLuxVideo(video), { once: true });
  video.addEventListener("canplay", () => startLuxVideo(video), { once: true });
  if (hero) {
    const startHero = () => {
      prepareLuxVideo(video);
      video.dataset.luxVideoVisible = "true";
      loadLuxVideo(video);
      video.preload = "auto";
      startLuxVideo(video);
    };
    if (luxIsMobile || document.readyState === "complete") startHero();
    else addEventListener("load", startHero, { once: true });
  } else if (!luxVideoObserver) {
    video.dataset.luxVideoVisible = "true";
    loadLuxVideo(video);
    video.preload = "auto";
    startLuxVideo(video);
  } else {
    luxVideoObserver.observe(video);
  }
};
const luxAutoplaySelector = "video[autoplay], video[data-lux-autoplay]";
document.querySelectorAll(luxAutoplaySelector).forEach(initLuxVideo);
addEventListener("pageshow", () => document.querySelectorAll(`${luxAutoplaySelector}[data-lux-video-visible]`).forEach(startLuxVideo));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) document.querySelectorAll(`${luxAutoplaySelector}[data-lux-video-visible]`).forEach(startLuxVideo);
});
new MutationObserver((records) => records.forEach(({ addedNodes, removedNodes }) => {
  addedNodes.forEach((node) => {
    if (!(node instanceof Element)) return;
    if (node.matches(luxAutoplaySelector)) initLuxVideo(node);
    node.querySelectorAll?.(luxAutoplaySelector).forEach(initLuxVideo);
  });
  removedNodes.forEach(node => {
    if (!(node instanceof Element)) return;
    [node, ...node.querySelectorAll(luxAutoplaySelector)].forEach(video => { luxPosterObserver?.unobserve(video); luxVideoObserver?.unobserve(video); });
  });
})).observe(document.body, { childList: true, subtree: true });
addEventListener("pointerdown", () => {
  document.querySelectorAll(`${luxAutoplaySelector}[data-lux-play-blocked]`).forEach(startLuxVideo);
}, { passive: true });

document.querySelectorAll(".lux-home-market-system").forEach((section) => {
  if (!("IntersectionObserver" in window)) {
    section.classList.add("is-media-ready");
    return;
  }
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    section.classList.add("is-media-ready");
    observer.disconnect();
  }, { rootMargin: "400px" });
  observer.observe(section);
});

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

document.querySelectorAll("[data-cert-quote-carousel]").forEach((carousel) => {
  const quotes = [...carousel.querySelectorAll("[data-cert-quote]")];
  const story = carousel.closest(".lux-cert-network-story");
  story?.querySelectorAll(".lux-cert-quote-nav").forEach((nav, index) => { nav.hidden = index > 0; });
  const images = [...(story?.querySelectorAll("[data-cert-quote-image]") || [])];
  const footers = [...carousel.querySelectorAll("[data-cert-quote-footer]")];
  const status = story?.querySelector("[data-cert-quote-status]");
  const count = Math.max(quotes.length, images.length, footers.length);
  if (count < 2) return;
  let index = 0;
  let timer;
  const show = (next) => {
    index = (next + count) % count;
    quotes.forEach((quote, quoteIndex) => {
      const active = quoteIndex === index % quotes.length;
      quote.hidden = !active;
      quote.classList.toggle("is-active", active);
    });
    images.forEach((image, imageIndex) => image.classList.toggle("is-active", imageIndex === index));
    if (images[index]) story?.style.setProperty("--lux-cert-quote-background", `url("${images[index].currentSrc || images[index].src}")`);
    footers.forEach((footer, footerIndex) => {
      const active = footerIndex === index % footers.length;
      footer.hidden = !active;
      footer.classList.toggle("is-active", active);
    });
    if (status) status.textContent = `${index + 1} / ${count}`;
  };
  const stop = () => window.clearInterval(timer);
  const start = () => {
    stop();
    if (!matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) timer = window.setInterval(() => show(index + 1), 4000);
  };
  story?.querySelectorAll("[data-cert-quote-prev]").forEach((button) => button.addEventListener("click", () => { show(index - 1); start(); }));
  story?.querySelectorAll("[data-cert-quote-next]").forEach((button) => button.addEventListener("click", () => { show(index + 1); start(); }));
  carousel.addEventListener("mouseenter", stop);
  carousel.addEventListener("mouseleave", start);
  carousel.addEventListener("focusin", stop);
  carousel.addEventListener("focusout", (event) => {
    if (!carousel.contains(event.relatedTarget)) start();
  });
  document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
  show(0);
  start();
});

document.querySelectorAll("[data-cert-media-carousel]").forEach((carousel) => {
  const slides = [...carousel.querySelectorAll("[data-cert-media-slide]")];
  carousel.querySelectorAll(".lux-cert-media-nav").forEach((nav, index) => { nav.hidden = index > 0; });
  if (slides.length < 2) return;
  let index = 0;
  let timer;
  let visible = false;
  const syncVideo = () => slides.forEach((slide, slideIndex) => {
    if (!(slide instanceof HTMLVideoElement)) return;
    if (visible && !document.hidden && slideIndex === index) {
      slide.preload = "auto";
      slide.play().catch(() => {});
    } else slide.pause();
  });
  const show = (next) => {
    index = (next + slides.length) % slides.length;
    slides.forEach((slide, slideIndex) => {
      const active = slideIndex === index;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", String(!active));
    });
    syncVideo();
  };
  const stop = () => window.clearInterval(timer);
  const start = () => {
    stop();
    if (visible && !(slides[index] instanceof HTMLVideoElement) && !matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) timer = window.setInterval(() => show(index + 1), 4000);
  };
  carousel.querySelector("[data-cert-media-prev]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    show(index - 1);
    start();
  });
  carousel.querySelector("[data-cert-media-next]")?.addEventListener("click", (event) => {
    event.stopPropagation();
    show(index + 1);
    start();
  });
  carousel.addEventListener("mouseenter", stop);
  carousel.addEventListener("mouseleave", start);
  carousel.addEventListener("focusin", stop);
  carousel.addEventListener("focusout", (event) => {
    if (!carousel.contains(event.relatedTarget)) start();
  });
  slides.filter((slide) => slide instanceof HTMLVideoElement).forEach((video) => video.addEventListener("ended", () => {
    if (video !== slides[index]) return;
    show(index + 1);
    start();
  }));
  if ("IntersectionObserver" in window) new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    syncVideo();
    if (visible) start();
    else stop();
  }, { threshold: .15 }).observe(carousel);
  else visible = true;
  document.addEventListener("visibilitychange", () => {
    syncVideo();
    if (document.hidden) stop();
    else start();
  });
  show(0);
  start();
});

document.querySelectorAll("[data-count-up]").forEach((counter) => {
  const target = Number(counter.dataset.countUp) || 0;
  const suffix = counter.dataset.countSuffix || "";
  const showFinal = () => {
    counter.textContent = `${target}${suffix}`;
  };
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showFinal();
    return;
  }
  const animate = () => {
    window.cancelAnimationFrame(frameId);
    const started = performance.now();
    const duration = 950;
    const frame = (now) => {
      const progress = Math.min(1, (now - started) / duration);
      const eased = 1 - (1 - progress) ** 3;
      counter.textContent = `${Math.round(target * eased)}${suffix}`;
      if (progress < 1) frameId = requestAnimationFrame(frame);
    };
    frameId = requestAnimationFrame(frame);
  };
  let frameId;
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(({ intersectionRatio }) => {
        if (intersectionRatio >= .35) animate();
      });
    }, { threshold: .35 });
    observer.observe(counter);
  } else {
    animate();
  }
});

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
  const product = document.querySelector("[data-product-page-reader]");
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
    let controls = ".lux-product-purchase, .lux-catalogue-trail";
    if (matchMedia("(max-width: 1023px)").matches) controls += ", .lux-product-formats, .lux-product-after-purchase";
    product.querySelectorAll(controls).forEach(node => guard.observe(node));
  };
  if (product) {
    if (banner && window.ResizeObserver) new ResizeObserver(protectActions).observe(banner);
    protectActions();
    window.addEventListener("resize", protectActions, { passive: true });
  }
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", luxInitCornerActions, { once: true });
else luxInitCornerActions();

function initLuxInfoPopovers() {
  const buttons = [...document.querySelectorAll("[data-info-popover]")];
  document.querySelectorAll("[data-gift-grid] > .group").forEach((card) => {
    const details = card.querySelector("[data-info-popover]");
    const media = card.querySelector(":scope > div:first-child");
    if (!details || !media) return;
    media.dataset.infoTitle = details.dataset.infoTitle || "";
    media.dataset.infoText = details.dataset.infoText || "";
    media.classList.add("lux-gift-media-trigger");
    media.setAttribute("role", "button");
    media.setAttribute("tabindex", "0");
    media.setAttribute("aria-label", details.getAttribute("aria-label") || "");
    buttons.push(media);
  });
  if (!buttons.length) return;

  const popover = document.createElement("div");
  popover.className = "lux-info-popover";
  popover.hidden = true;
  document.body.appendChild(popover);

  let activeButton = null;
  let closeTimer = 0;

  const clearCloseTimer = () => {
    clearTimeout(closeTimer);
    closeTimer = 0;
  };
  const close = () => {
    clearCloseTimer();
    popover.hidden = true;
    if (activeButton) activeButton.setAttribute("aria-expanded", "false");
    activeButton = null;
  };
  const scheduleClose = () => {
    clearCloseTimer();
    closeTimer = setTimeout(() => {
      if (activeButton?.matches(":hover, :focus") || popover.matches(":hover, :focus-within")) return;
      close();
    }, 90);
  };
  const place = (button) => {
    const rect = button.getBoundingClientRect();
    const top = Math.min(window.innerHeight - 150, rect.bottom + 12);
    const left = Math.min(window.innerWidth - 280, Math.max(16, rect.right - 260));
    popover.style.top = `${Math.max(16, top)}px`;
    popover.style.left = `${left}px`;
  };
  const open = (button) => {
    clearCloseTimer();
    if (activeButton === button && !popover.hidden) {
      place(button);
      return;
    }
    if (activeButton) activeButton.setAttribute("aria-expanded", "false");
    activeButton = button;
    button.setAttribute("aria-expanded", "true");
    popover.innerHTML = `<strong>${luxEscapeCoreHtml(button.dataset.infoTitle || "")}</strong><p>${luxEscapeCoreHtml(button.dataset.infoText || "")}</p>`;
    place(button);
    popover.hidden = false;
  };

  buttons.forEach((button) => {
    if (button instanceof HTMLButtonElement) button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-expanded", "false");
    button.addEventListener("mouseenter", () => open(button));
    button.addEventListener("focus", () => open(button));
    button.addEventListener("click", () => open(button));
    button.addEventListener("mouseleave", scheduleClose);
    button.addEventListener("blur", scheduleClose);
  });
  popover.addEventListener("mouseenter", clearCloseTimer);
  popover.addEventListener("mouseleave", scheduleClose);
  document.addEventListener("click", (event) => {
    if (!popover.contains(event.target) && !activeButton?.contains(event.target)) close();
  });
  window.addEventListener("resize", close);
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
}

function initLuxGiftScroller() {
  document.querySelectorAll("[data-gift-grid]").forEach((grid) => {
    const section = grid.closest(".lux-gift-catalogue-section");
    const buttons = section?.querySelectorAll("[data-gift-scroll]") || [];
    let timer, hintTimer, resumeTimer, visible = false;
    const max = () => grid.scrollWidth - grid.clientWidth;
    const sync = () => buttons.forEach((button) => {
      const limit = max();
      const disabled = limit <= 1 || (Number(button.dataset.giftScroll) < 0 ? grid.scrollLeft <= 1 : grid.scrollLeft >= limit - 1);
      button.disabled = disabled;
      button.setAttribute("aria-disabled", String(disabled));
    });
    const advance = () => {
      const limit = max();
      if (limit <= 1) return;
      grid.scrollTo({ left: grid.scrollLeft >= limit - 1 ? 0 : Math.min(grid.scrollLeft + grid.clientWidth, limit), behavior: "smooth" });
    };
    const stop = () => window.clearInterval(timer);
    const cancelHint = () => {
      window.clearTimeout(hintTimer);
      window.clearTimeout(resumeTimer);
    };
    const start = () => {
      stop();
      if (visible && !matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches && max() > 1) timer = window.setInterval(advance, 4000);
    };
    const hint = () => {
      const limit = max();
      if (limit <= 1) return;
      cancelHint();
      stop();
      grid.scrollTo({ left: 0, behavior: "auto" });
      hintTimer = window.setTimeout(() => {
        if (!visible) return;
        grid.scrollTo({ left: limit, behavior: "smooth" });
        hintTimer = window.setTimeout(() => {
          grid.scrollTo({ left: 0, behavior: "smooth" });
          resumeTimer = window.setTimeout(start, 850);
        }, 850);
      }, 40);
    };
    buttons.forEach((button) => button.addEventListener("click", () => {
      cancelHint();
      if (!button.disabled) grid.scrollBy({ left: Number(button.dataset.giftScroll) * grid.clientWidth, behavior: "smooth" });
      start();
    }));
    grid.addEventListener("scroll", sync, { passive: true });
    grid.addEventListener("pointerdown", cancelHint, { passive: true });
    grid.addEventListener("wheel", cancelHint, { passive: true });
    grid.addEventListener("mouseenter", stop);
    grid.addEventListener("mouseleave", start);
    grid.addEventListener("focusin", stop);
    grid.addEventListener("focusout", (event) => { if (!grid.contains(event.relatedTarget)) start(); });
    window.addEventListener("resize", () => { sync(); start(); });
    document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
    if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches) {
      const observer = new IntersectionObserver(([entry]) => {
        const wasVisible = visible;
        visible = entry.intersectionRatio >= .25;
        if (visible && !wasVisible) hint();
        else if (!visible) {
          cancelHint();
          stop();
        }
      }, { threshold: [.25] });
      observer.observe(section || grid);
    } else {
      visible = true;
    }
    requestAnimationFrame(() => { sync(); start(); });
  });
}

// On touch screens, focus the preview itself and leave its controls idle.
function luxShowMediaDialog(dialog) {
  const touch = matchMedia("(pointer: coarse), (max-width: 767px)").matches;
  dialog.autofocus = touch;
  dialog.showModal();
  if (touch) dialog.focus({preventScroll: true});
}

function initLuxPartnershipLightbox() {
  const triggers = [...document.querySelectorAll("[data-partnership-image], .lux-brand-promise-card > img")];
  if (!triggers.length || typeof HTMLDialogElement === "undefined") return;

  const isChinese = document.documentElement.lang?.toLowerCase().startsWith("zh");
  const viewLabel = isChinese ? "查看大图" : "View large image";
  const closeLabel = isChinese ? "关闭大图" : "Close image";
  const dialog = document.createElement("dialog");
  dialog.className = "lux-partnership-lightbox";
  dialog.setAttribute("aria-label", viewLabel);
  dialog.innerHTML = `<div class="lux-image-lightbox-frame"><button type="button" data-partnership-lightbox-close aria-label="${closeLabel}"><svg class="lux-lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12"/><path d="m6 6 12 12"/></svg></button><img alt=""></div>`;
  document.body.appendChild(dialog);

  const lightboxImage = dialog.querySelector("img");
  const close = () => dialog.open && dialog.close();

  triggers.forEach((trigger) => {
    if (!trigger.hasAttribute("role")) trigger.setAttribute("role", "button");
    if (!trigger.hasAttribute("tabindex")) trigger.tabIndex = 0;
    const sourceImage = trigger.matches("img") ? trigger : trigger.querySelector("img");
    if (!sourceImage) return;
    trigger.setAttribute("aria-label", `${viewLabel}：${sourceImage.alt}`);
    const open = () => {
      const currentImage = trigger.matches("img")
        ? trigger
        : trigger.querySelector("[data-cert-media-slide].is-active") || trigger.querySelector("img");
      if (!currentImage || currentImage instanceof HTMLVideoElement) return;
      lightboxImage.src = currentImage.currentSrc || currentImage.src;
      lightboxImage.alt = currentImage.alt;
      luxShowMediaDialog(dialog);
    };
    trigger.addEventListener("click", open);
    trigger.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      event.preventDefault();
      open();
    });
  });

  dialog.addEventListener("click", (event) => {
    if (event.target === dialog || event.target.closest("[data-partnership-lightbox-close]")) close();
  });
}


/* Reserve slots for the first/last page and any gaps, shifting the whole
   window to the near end instead of leaving empty space at either edge. */
function luxPageWindow(page, pages, slots) {
  const count = Math.max(5, slots);
  const range = (start, length) => Array.from({ length }, (_, i) => start + i);
  if (pages <= count) return range(1, pages);
  const middle = count - 4;
  const start = page - Math.floor((middle - 1) / 2);
  if (start <= 3) return [...range(1, count - 2), null, pages];
  if (start + middle >= pages - 1) return [1, null, ...range(pages - count + 3, count - 2)];
  return [1, null, ...range(start, middle), null, pages];
}

// Each gap is a native picker for just the pages omitted at that position.
function luxPageJump(first, last, zh) {
  const label = zh ? `跳转到第 ${first} 至 ${last} 页` : `Go to page ${first}–${last}`;
  const items = Array.from({ length: last - first + 1 }, (_, i) => `<option>${first + i}</option>`);
  return `<select data-jump aria-label="${label}" title="${label}"><option value="" selected disabled>…</option>${items.join("")}</select>`;
}

// Keep room for two 44px arrows and five or seven numbered positions.
function luxPageSlots(width) {
  return width < 9 * 44 ? 5 : 7;
}

function luxCreatePagination(mount, { total, pageCount = size => Math.ceil(total() / size), onChange, pageSize = 20, adjustable = true, responsive = false, scrollTarget = mount }) {
  const zh = document.documentElement.lang?.startsWith("zh");
  let page = 1;
  let size = pageSize;
  let slots;
  let showSize;
  mount.classList.add("lux-pagination");
  mount.setAttribute("aria-label", zh ? "翻页" : "Pagination");
  const options = (values, selected) => values.map(value =>
    `<option value="${value}"${selected === value ? " selected" : ""}>${value}</option>`).join("");
  const controls = (resize = false) => {
    const width = mount.clientWidth;
    const count = luxPageSlots(width);
    const hasSize = adjustable || (responsive && width < 600) || size !== pageSize;
    if (resize && (!width || (slots === count && showSize === hasSize))) return;
    slots = count;
    showSize = hasSize;
    const pages = Math.max(1, pageCount(size));
    const sizeLabel = zh ? "每页显示" : "Items per page";
    const sizes = [...new Set([pageSize, 10, 20, 50, 100])].sort((a, b) => a - b);
    const sizeControl = showSize ? `<label>${zh ? "每页显示" : "Per page"}<select data-size aria-label="${sizeLabel}">${options(sizes, size)}</select></label>` : "";
    const arrow = (direction, label, disabled) =>
      `<button type="button" data-page="${direction}" aria-label="${label}"${disabled ? " disabled" : ""}></button>`;
    const prev = arrow("prev", zh ? "上一页" : "Previous", page === 1);
    const next = arrow("next", zh ? "下一页" : "Next", page === pages);
    const numbered = luxPageWindow(page, pages, slots).map((value, i, range) => value === null
      ? luxPageJump(range[i - 1] + 1, range[i + 1] - 1, zh)
      : `<button type="button" data-page="${value}" aria-label="${zh ? `第 ${value} 页` : `Page ${value}`}"${page === value ? ' aria-current="page"' : ""}>${value}</button>`).join("");
    const refocus = resize && mount.contains(document.activeElement);
    mount.innerHTML = `<div class="lux-pagination-pages">${prev}${numbered}${next}</div>${sizeControl}`;
    if (refocus) mount.querySelector('[aria-current="page"]').focus({ preventScroll: true });
  };
  const draw = () => {
    page = Math.max(1, Math.min(page, pageCount(size)));
    onChange(page, size);
    controls();
  };
  const change = (value, focus, scroll = true) => {
    page = value;
    draw();
    const target = mount.querySelector(focus);
    const active = !target || target.disabled ? mount.querySelector('[aria-current="page"]') : target;
    active?.focus({ preventScroll: true });
    if (scroll) (typeof scrollTarget === "function" ? scrollTarget() : scrollTarget).scrollIntoView({ block: "start" });
  };
  mount.addEventListener("change", (event) => {
    const select = event.target;
    if (select.matches("[data-jump]") && select.value) change(Number(select.value), '[aria-current="page"]');
    if (select.matches("[data-size]")) {
      size = Number(select.value);
      change(1, "[data-size]", responsive);
    }
  });
  mount.addEventListener("click", (event) => {
    const button = event.target.closest("[data-page]");
    if (!button || button.disabled) return;
    const value = button.dataset.page;
    change(value === "prev" ? page - 1 : value === "next" ? page + 1 : Number(value), `[data-page="${value}"]`);
  });
  draw();
  // Reflow only the controls. Resizing must not reset results or scroll position.
  const reflow = () => controls(true);
  if ("ResizeObserver" in window) new ResizeObserver(reflow).observe(mount);
  else window.addEventListener("resize", reflow);
  return { reset: () => { page = 1; draw(); }, setPage: (value, perPage = size) => { page = value; size = perPage; draw(); } };
}

function initLuxRecipePagination() {
  const library = document.querySelector("[data-recipe-library]");
  if (!library) return;
  const sections = [...document.querySelectorAll("#italian-flavor-recipes, [data-recipe-panel], #olive-recipes, #truffle-recipes, #healthy-light-recipes, #china-family-recipes")];
  const nav = document.createElement("nav");
  const firstPageEnd = sections.at(-1);
  let panelState = new Map();
  let currentPage = 1;
  const pagination = luxCreatePagination(nav, { total: () => 2, adjustable: false, pageSize: 1, scrollTarget: () => library.hidden ? sections[0] : library, onChange: (page) => {
    if (page === 2 && currentPage !== 2) panelState = new Map(sections.filter((section) => section.hasAttribute("data-recipe-panel")).map((section) => [section, section.hidden]));
    sections.forEach((section) => { section.dataset.recipePage = "1"; section.hidden = page === 2 || (section.hasAttribute("data-recipe-panel") && (panelState.get(section) ?? section.hidden)); });
    library.hidden = page !== 2;
    if (page === 2) library.append(nav);
    else if (firstPageEnd) firstPageEnd.append(nav);
    else library.before(nav);
    currentPage = page;
  } });
  if (window.luxReadingList?.page === 2) pagination.setPage(2);
  else if (location.hash === "#recipe-library") { pagination.setPage(2); requestAnimationFrame(() => library.scrollIntoView({ block: "start" })); }
  addEventListener("hashchange", () => {
    pagination.setPage(location.hash === "#recipe-library" ? 2 : 1);
    if (location.hash === "#recipe-library") requestAnimationFrame(() => library.scrollIntoView({ block: "start" }));
  });
}

// Set the initial recipe page before journal.js fills the second page.
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initLuxRecipePagination);
else initLuxRecipePagination();

// Reuse the WordPress links, including their query parameters and aria-current.
document.querySelectorAll(".lux-academy-pagination [data-page-url]").forEach(row => {
  const page = Number(row.dataset.current);
  const pages = Number(row.dataset.total);
  const wide = luxPageWindow(page, pages, 7);
  const [prev, ...links] = row.children;
  const next = links.pop();
  if (pages <= 5 || links.length !== wide.length || !row.dataset.pageUrl.includes("999999999")) return;
  const pageUrl = value => row.dataset.pageUrl.replace("999999999", value);
  // Four pages from either end, WordPress uses a gap for one number.
  // Restore that link so the desktop range has no unselectable page.
  wide.forEach((value, i) => {
    if (value === null || !links[i].classList.contains("dots")) return;
    const link = document.createElement("a");
    link.className = "page-numbers";
    link.href = pageUrl(value);
    link.textContent = value;
    links[i] = link;
  });
  const zh = document.documentElement.lang?.startsWith("zh");
  let slots;
  const render = () => {
    const count = luxPageSlots(row.clientWidth);
    if (slots === count) return;
    slots = count;
    const focused = row.contains(document.activeElement);
    row.replaceChildren(prev);
    luxPageWindow(page, pages, slots).forEach((value, i, range) => {
      if (value === null) row.insertAdjacentHTML("beforeend", luxPageJump(range[i - 1] + 1, range[i + 1] - 1, zh));
      else row.append(links[wide.indexOf(value)]);
    });
    row.append(next);
    if (focused) row.querySelector("a")?.focus({ preventScroll: true });
  };
  row.addEventListener("change", ({ target }) => {
    if (target.matches("[data-jump]") && target.value) location.assign(pageUrl(target.value));
  });
  render();
  if ("ResizeObserver" in window) new ResizeObserver(render).observe(row);
});

function initLuxRecipePanels() {
  const buttons = [...document.querySelectorAll("[data-recipe-panel-open]")];
  const panels = [...document.querySelectorAll("[data-recipe-panel]")];
  if (!buttons.length || !panels.length) return;
  buttons.forEach((button) => button.addEventListener("click", () => {
    const id = button.dataset.recipePanelOpen;
    const opening = button.getAttribute("aria-expanded") !== "true";
    panels.forEach((panel) => { panel.hidden = !opening || panel.id !== id; });
    buttons.forEach((item) => {
      const active = opening && item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-expanded", String(active));
    });
    if (opening) document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));
  const initial = buttons.find((button) => button.dataset.recipePanelOpen === (window.luxReadingList?.panel || "breakfast")) || buttons[0];
  panels.forEach((panel) => { panel.hidden = panel.id !== initial.dataset.recipePanelOpen; });
  initial.classList.add("is-active");
  initial.setAttribute("aria-expanded", "true");
}

function initLuxRecipeCtas() {
  const label = document.documentElement.lang?.startsWith("zh") ? "阅读详情" : "Read More";
  document.querySelectorAll(".lux-recipe-anchor .lux-reader-card[data-reader-open]").forEach((card) => {
    const cta = card.querySelector(".lux-reader-cta") || card.querySelector("button[data-reader-open],a[data-reader-open]") || document.createElement("button");
    const media = card.closest(".lux-olive-recipe-stories, .lux-recipe-theme-grid") ? card.querySelector(":scope > div") || card : card;
    if (cta.parentElement !== media) media.appendChild(cta);
    if (cta.tagName === "BUTTON") cta.type = "button";
    cta.classList.add("lux-reader-cta");
    cta.dataset.readerOpen = card.dataset.readerOpen;
    cta.textContent = label;
  });
}

function initLuxAwardLightbox() {
  const triggers = [...document.querySelectorAll("[data-cert-award-open]")];
  if (!triggers.length || typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.className = "lux-cert-award-dialog";
  dialog.innerHTML = '<button type="button" aria-label="Close">\u00d7</button><img alt="">';
  document.body.appendChild(dialog);
  const image = dialog.querySelector("img");
  const close = dialog.querySelector("button");
  triggers.forEach((trigger) => trigger.addEventListener("click", () => {
    image.src = trigger.dataset.certAwardOpen;
    image.alt = trigger.querySelector("img")?.alt || "";
    luxShowMediaDialog(dialog);
  }));
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); });
}

function initLuxSectionFlips() {
  document.querySelectorAll("[data-section-flips] .lux-section-flip").forEach(button => {
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => {
      const flipped = button.classList.toggle("is-flipped");
      button.setAttribute("aria-pressed", String(flipped));
    });
  });
}

function initLuxVisionCards(principles = new Map()) {
  const cards = document.querySelectorAll('.lux-vision-page .direction-card-media');
  if (!cards.length && !principles.size) return;
  const tiles = [...principles.keys()];
  const centered = (items, center) => {
    let active = null, distance = Infinity;
    items.forEach(card => {
      const rect = card.getBoundingClientRect();
      const next = Math.abs((rect.top + rect.bottom) / 2 - center);
      if (rect.top <= center && rect.bottom >= center && next < distance) {
        active = card;
        distance = next;
      }
    });
    return active;
  };
  let scheduled = false, tracking = false;
  const update = () => {
    scheduled = false;
    const mobile = matchMedia('(max-width: 600px), (hover: none)').matches;
    const stacked = tiles.length && matchMedia('(max-width: 767px)').matches;
    const viewport = window.visualViewport;
    const center = (viewport?.offsetTop || 0) + (viewport?.height || window.innerHeight) / 2;
    const active = mobile ? centered(cards, center) : null;
    const reading = stacked ? centered(tiles, center) : null;
    cards.forEach(card => card.classList.toggle('is-active', card === active));
    // Clear the last mobile selection once on returning to the desktop hover layout.
    if (stacked || tracking) principles.forEach((show, card) => show(card === reading));
    tracking = stacked;
  };
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(update);
  };
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  window.visualViewport?.addEventListener('scroll', schedule, {passive:true});
  window.visualViewport?.addEventListener('resize', schedule);
  update();
  cards.forEach(card => {
    card.addEventListener('click', event => {
      if (!matchMedia('(max-width: 600px), (hover: none)').matches || event.detail === 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (card.classList.contains('is-active') && event.target.closest('.direction-card-action')) return;
      event.preventDefault();
    });
  });
}

function initLuxHomeServiceCards() {
  const cards = document.querySelectorAll('.lux-home-service-card');
  cards.forEach(card => {
    const figure = card.querySelector('figure');
    const action = card.querySelector('div > b');
    if (!figure || !action) return;
    figure.append(action);
    bindImageAction(cards, card, 'figure', 'b');
  });
}

// Touch previews the photo action first. Captions and keyboard links navigate directly.
function bindImageAction(cards, card, media, action) {
  card.addEventListener('click', event => {
    if (!matchMedia('(hover: none)').matches || event.detail === 0 || !event.target.closest(media)) return;
    if (card.classList.contains('is-active') && event.target.closest(action)) return;
    event.preventDefault();
    cards.forEach(other => other.classList.toggle('is-active', other === card));
  });
  card.addEventListener('focusout', () => card.classList.remove('is-active'));
}

function initVisionInteractions() {
  const links = document.querySelectorAll('.lux-vision-page .tc-item, .lux-vision-page .tc-contact');
  links.forEach(link => bindImageAction(links, link, '.tc-media, .direction-card-action, .tc-contact', '.direction-card-action'));

  const principles = new Map();
  document.querySelectorAll('.lux-vision-page .principle-grid > div').forEach((card, index) => {
    const title = card.querySelector('h2');
    const copy = card.querySelector('p');
    if (!title || !copy || card.querySelector('button')) return;
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'principle-toggle';
    toggle.setAttribute('aria-label', title.textContent.trim());
    if (!copy.id) copy.id = 'vision-principle-' + index;
    toggle.setAttribute('aria-controls', copy.id);
    const show = expanded => {
      if (toggle.getAttribute('aria-expanded') === String(expanded)) return;
      card.classList.toggle('is-showing-copy', expanded);
      toggle.setAttribute('aria-expanded', String(expanded));
      title.setAttribute('aria-hidden', String(expanded));
      copy.setAttribute('aria-hidden', String(!expanded));
    };
    card.append(toggle);
    card.classList.add('has-toggle');
    show(false);
    principles.set(card, show);
    toggle.addEventListener('pointerenter', event => {
      if (event.pointerType === 'mouse' && !matchMedia('(max-width: 767px)').matches) show(true);
    });
    toggle.addEventListener('pointerleave', event => {
      if (event.pointerType === 'mouse' && !matchMedia('(max-width: 767px)').matches) show(false);
    });
    toggle.addEventListener('click', event => {
      if (event.pointerType !== 'mouse') show(toggle.getAttribute('aria-expanded') !== 'true');
    });
    toggle.addEventListener('keydown', event => { if (event.key === 'Escape') show(false); });
    toggle.addEventListener('blur', () => show(false));
  });
  return principles;
}

document.addEventListener("DOMContentLoaded", () => {
  initLuxHomeServiceCards();
  const principles = initVisionInteractions();
  initLuxVisionCards(principles);
  initLuxMobileParallax();
  initLuxScrollReveal();
  initLuxIconMotion();
  initLuxInfoPopovers();
  initLuxGiftScroller();
  initLuxPartnershipLightbox();
  initLuxRecipePanels();
  initLuxRecipeCtas();
  initLuxAwardLightbox();
  initLuxSectionFlips();
});

// Keep short Chinese words together without inserting spaces or changing text.
function luxChineseWords(text) {
  const fragment = document.createDocumentFragment();
  const words = Array.from(new Intl.Segmenter("zh", {granularity: "word"}).segment(text), part => part.segment);
  for (let i = 0; i < words.length; i++) {
    let segment = words[i];
    // Dictionaries sometimes split both halves of a two-character noun.
    if (/^[和与]$/.test(segment) && [words[i+1], words[i+2]].every(word => /^\p{Script=Han}$/u.test(word))) {
      segment += words[++i] + words[++i];
    }
    if (/^\p{Script=Han}{2,4}$/u.test(segment)) {
      const phrase = document.createElement("span");
      phrase.className = "lux-heading-word";
      phrase.textContent = segment;
      fragment.append(phrase);
    } else fragment.append(segment);
  }
  return fragment;
}
window.luxGroupHeading = heading => {
  if (!heading || heading.childElementCount || !window.Intl?.Segmenter ||
      !document.documentElement.lang.startsWith("zh") || !matchMedia("(max-width: 680px)").matches) return;
  heading.replaceChildren(luxChineseWords(heading.textContent));
};
window.luxGroupHeading(document.getElementById("lux-article-title"));

// Reuse the published links, consent actions and bound newsletter form.
// Details are expanded in the desktop grid and user-toggleable on touch layouts.
function luxArrangeFooter() {
  const footer = document.querySelector(".lux-footer");
  const grid = footer?.querySelector(".lux-footer-grid");
  const nav = grid?.querySelector("nav");
  const brand = grid?.querySelector(".lux-footer-brand");
  const legal = brand?.querySelector(".lux-footer-legal");
  const social = grid?.querySelector(".lux-footer-social");
  const contact = grid?.querySelector('a[href^="mailto:"]')?.parentElement;
  const signup = document.querySelector(".lux-newsletter:not(.lux-home-inline-newsletter)");
  if (!nav || !legal || !social || !contact || !signup || grid.classList.contains("lux-directory")) return;
  footer.id ||= "site-footer";
  const desktop = matchMedia("(min-width: 1024px)");
  const labels = window.LUXUREAT_SHARED?.footer || {};
  const titles = [labels.service, labels.explore, labels.company, labels.legal];
  // Without a complete set of headings leave the original, accessible WP links open.
  if (!titles.every(title => title?.trim())) return;
  const company = document.createElement("nav");
  for (const link of [...nav.children]) {
    const path = new URL(link.href, location.href).pathname;
    if (/\/(?:about-us|our-vision|cooperation|certification|import-export-services|china-market-insights)\/?$/.test(path)) company.append(link);
    if (/\/contact\/?$/.test(path)) contact.prepend(link);
  }
  const story = brand.querySelector(".lux-footer-brand-main");
  const bottom = footer.querySelector(".lux-footer-bottom");
  const logo = story?.querySelector(":scope > img");
  const home = document.querySelector(".lux-header a.lux-brand[href]");
  // Keep the WordPress mark, alt text and responsive sources visible even
  // while either level of the directory is closed.
  if (logo && bottom) {
    const mark = document.createElement(home && logo.alt.trim() ? "a" : "span");
    mark.className = "lux-directory-logo";
    if (mark.tagName === "A") mark.href = home.href;
    mark.append(logo);
    bottom.prepend(mark);
  }
  // Keep the full CMS description available without a long block under the links.
  if (story?.textContent.trim() && labels.profile) {
    const disclosure = document.createElement("details");
    disclosure.className = "lux-directory-profile";
    const title = document.createElement("summary");
    title.textContent = labels.profile;
    story.replaceWith(disclosure);
    disclosure.append(title, story);
    // Group only the visible copy on first expansion. Leave the editor's
    // breaks, inline markup and links in place.
    disclosure.addEventListener("toggle", () => {
      if (!disclosure.open || !window.Intl?.Segmenter || !story.matches(":lang(zh)")) return;
      for (const paragraph of story.querySelectorAll("p")) {
        for (const node of [...paragraph.childNodes]) {
          if (node.nodeType === 3 && node.data.trim()) node.replaceWith(luxChineseWords(node.data));
        }
      }
    }, { once: true });
  }
  const newsletterTitle = signup.querySelector(".lux-newsletter-copy h2");
  if (newsletterTitle && !newsletterTitle.children.length) {
    const parts = newsletterTitle.textContent.split(/[｜|]/);
    const brand = window.LUXUREAT_SHARED?.copy?.brand;
    if (brand && parts.length === 2 && parts[0].trim().toLowerCase().startsWith(brand.toLowerCase()) && parts[1].trim()) {
      newsletterTitle.textContent = parts[1].trim();
    }
  }
  // Split only the separated registry suffix. Preserve links, partner blocks
  // and controls, regardless of the order the support scripts load in.
  const notice = bottom && [...bottom.childNodes].find(n => n.nodeType === 3 && n.textContent.includes("©"));
  if (notice) {
    const [copyright, registry] = notice.textContent.trim().split(/\s+[｜|]\s+(?=[^｜|]+$)/u);
    const legalName = document.createElement("span");
    legalName.className = "lux-directory-copyright";
    const [mark, owner] = copyright.split(/｜(.+)/u);
    legalName.textContent = mark;
    if (owner) {
      const divider = document.createElement("span");
      divider.textContent = "｜";
      const companyName = document.createElement("span");
      companyName.textContent = owner;
      legalName.append(divider, companyName);
    }
    notice.replaceWith(legalName);
    if (registry) {
      const code = document.createElement("span");
      code.className = "lux-directory-registry";
      code.textContent = registry;
      bottom.append(code);
    }
  }
  brand.prepend(company);
  const intro = document.createElement("div");
  intro.className = "lux-directory-intro";
  intro.append(signup);
  const sections = [contact, nav, brand, legal].map((content, i) => {
    const section = document.createElement("details");
    const heading = document.createElement("summary");
    heading.textContent = titles[i];
    section.className = "lux-directory-column";
    heading.addEventListener("click", event => { if (desktop.matches) event.preventDefault(); });
    section.append(heading, content);
    return section;
  });
  const sync = () => {
    // Keep social links in view when the mobile navigation is folded.
    (desktop.matches ? contact : intro).append(social);
    for (const section of sections) {
      if (desktop.matches) section.removeAttribute("name");
      else section.setAttribute("name", "lux-footer-sections");
      section.open = desktop.matches;
      section.firstElementChild.tabIndex = desktop.matches ? -1 : 0;
    }
  };
  grid.classList.add("lux-directory");
  // Keep the black subscription band outside the constrained link columns.
  grid.before(intro);
  grid.replaceChildren(...sections);
  desktop.addEventListener("change", sync);
  sync();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", luxArrangeFooter, { once: true });
else luxArrangeFooter();
