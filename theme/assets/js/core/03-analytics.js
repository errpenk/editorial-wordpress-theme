const luxDelayedAnalytics = document.querySelectorAll("template[data-lux-analytics-scripts]");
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
