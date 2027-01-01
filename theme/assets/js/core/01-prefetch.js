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
const luxContentPrefetch = new Map();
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
