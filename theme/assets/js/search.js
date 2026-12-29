// Keep complete sentences from one WordPress summary, independent of the match location.
const luxSearchExcerpt = (summary, zh) => {
  const text = (summary || "").replace(/\s+/g, " ").trim();
  const limit = zh ? 90 : 180;
  if (text.length <= limit) return text;
  const start = text.slice(0, limit);
  const sentences = text.slice(0, limit + 1).match(/.*?(?:[。！？]|[.!?](?=\s|$))["”’」』]?/gu) || [];
  let preview = "";
  for (const sentence of sentences) {
    if ((preview + sentence).length > limit) break;
    preview += sentence;
  }
  if (preview) return preview.trim();
  const boundary = Math.max(start.lastIndexOf("，"), start.lastIndexOf(", "), start.lastIndexOf("；"));
  if (boundary >= limit / 2) return start.slice(0, boundary).trimEnd() + "…";
  const space = start.lastIndexOf(" ");
  return (!zh && space > 0 ? start.slice(0, space) : start).trimEnd() + "…";
};

// Fold only the comparison strings. Never change WordPress titles or excerpts.
const luxSearchFold = value => String(value || "").normalize("NFKC").toLowerCase()
  .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/鱼籽酱/g, "鱼子酱").replace(/奥赛特拉/g, "奥西特拉").replace(/贝鲁加/g, "贝鲁迦")
  .replace(/\b(?:oscietra|osetra)\b/g, "oscetra").replace(/\bbaeri\b/g, "baerii")
  .replace(/\b(luxur|caviar)\s+eat\b/g, "$1eat").replace(/\btruffle\s+eat\b/g, "truffleat")
  .replace(/\btruffl\s+elixir\b/g, "trufflelixir").replace(/\btin\s+caviar\b/g, "tincaviar")
  .replace(/(\d+(?:[.,]\d+)?)\s*(毫升|千克|公斤|克|ml\b|kg\b|kilograms?\b|grams?\b|gr?\b)/g,
    (_, number, unit) => {
      const value = Number(number.replace(",", "."));
      if (/^(千克|公斤|k)/.test(unit)) return Number((value * 1000).toFixed(3)) + "g";
      return value + (unit === "ml" || unit === "毫升" ? "ml" : "g");
    })
  .replace(/\s+/g, " ").trim();

// Some tins have a packaging type as their unit. Only use the labelled
// pack-size list in that case, never quantities from serving suggestions.
const luxProductSizes = (unit, title, text) => {
  const amounts = /\d+(?:\.\d+)?(?:g|ml)\b/g;
  const explicit = luxSearchFold(unit).match(amounts) || title.match(amounts);
  if (explicit) return new Set(explicit);
  const list = text.match(/(?:包装规格|pack sizes?)\s*(?:常规罐|standard metal tins of)?\s*((?:\d+(?:\.\d+)?(?:g|ml)?\s*(?:、|,|and)\s*)*\d+(?:\.\d+)?(?:g|ml)\b)/);
  return new Set(list?.[1].replace(/(\d)\s*、/g, "$1g、").match(amounts) || []);
};

const luxSearchFields = new WeakMap();
const luxSearchIndex = item => {
  if (!luxSearchFields.has(item)) {
    const title = luxSearchFold(item.title);
    const name = luxSearchFold([title, item.brand, item.alias, item.unit, item.eyebrow].filter(Boolean).join(" "));
    const text = luxSearchFold(item.searchText || item.text);
    luxSearchFields.set(item, {
      title, name, sku: luxSearchFold(item.sku), text: name + " " + text,
      sizes: item.type === "product" ? luxProductSizes(item.unit, title, text) : new Set(),
    });
  }
  return luxSearchFields.get(item);
};

const luxSearchMatches = (records, terms) => {
  const query = luxSearchFold(terms.join(" "));
  if (!query) return [];
  const tokens = query.replace(/鲟鱼籽/g, "鱼子酱").replace(/进口服务/g, "进口 服务").replace(/(\d+(?:\.\d+)?(?:kg|g|ml)\b)/g, " $1 ")
    .replace(/([黑白]松露)(油|酱)/g, "$1 $2")
    .replace(/(鱼子酱)(怎么|如何|开封后|保存|空罐)/g, "$1 $2")
    .replace(/(怎么|如何)(保存|吃)/g, " $2 ").replace(/(开封后)(保存)/g, "$1 $2")
    .replace(/\b(?:how to store|how long does (.+?) last|storage|storing)\b/g, "$1 store")
    .replace(/(白松露)和(黑松露)的区别/g, "$1 $2")
    .replace(/\s+vs\.?\s+/g, " ").trim().split(/\s+/);
  const sizes = tokens.filter(t => /^\d+(?:\.\d+)?(?:kg|g|ml)$/.test(t));
  const words = tokens.filter(t => !sizes.includes(t));
  const sizePatterns = sizes.map(size => new RegExp("(^|[^0-9.])" + size.replace(".", "\\.") + "\\b"));
  const info = /保存|怎么|如何|区别|\b(?:how|storage|store|storing|vs|difference)\b/.test(query);
  const quote = /报价|采购|贴牌|自有品牌|品牌进入中国|寄样|询价|批发|\b(?:wholesale|quote|private label|oem|market entry|brand to china|sourcing from china|samples)\b/.test(query);
  const includes = (field, word) => {
    if (word === "store") return /\b(?:stor(?:e|age|ing)|shelf life)\b/.test(field);
    if (word === "tiramisu") return /tiramisu|提拉米苏/.test(field);
    return field.includes(word);
  };
  const hits = [];
  for (const item of records) {
    const {title, name, sku, text, sizes: available} = luxSearchIndex(item);
    const product = item.type === "product";
    const exact = title === query;
    const code = sku === query;
    const enquiry = quote && item.type === "page" && /\/cooperation\/?$/.test(item.href);
    const sizeMatch = sizes.every(size => available.has(size));
    const full = text.includes(query);
    const quotedProduct = product && quote && ((sku && tokens.includes(sku)) ||
      (sku && query.replace(/报价|询价|采购|\bquote\b/g, "").trim() === sku) || (title && query.includes(title)));
    const found = words.every(word => includes(text, word));
    const sizeText = !product && sizePatterns.every(pattern => pattern.test(text));
    if (!(exact || code || enquiry || quotedProduct || (found && (sizeMatch || sizeText)) || (full && !sizes.length))) continue;
    const titleMatch = words.every(word => includes(title, word));
    const nameMatch = words.every(word => includes(name, word));
    const guide = info && ["blog", "recipe", "article"].includes(item.type);
    let score = code ? 1200 : exact ? 1100 : enquiry ? 900 :
      (titleMatch ? 400 : nameMatch ? 350 : 0) + (title.includes(query) ? 80 : 0) +
      (product ? 30 : 0) + (guide ? 180 : 0) + (name.includes(query) ? 20 : 0);
    if (product && !info && titleMatch && /[黑白]松露[酱油]|truffle (oil|sauce)/.test(query)) {
      score += 150 + (title.startsWith(words.join(title.includes("松露") ? "" : " ")) ? 30 : 0);
    }
    if (item.brand && luxSearchFold(item.brand) === query) score = Math.max(score, 800);
    if (quotedProduct) score = Math.max(score, 950);
    hits.push({item, score});
  }
  return hits.sort((a, b) => b.score - a.score || (b.item.sortDate || "").localeCompare(a.item.sortDate || "")).map(hit => hit.item);
};

(() => {
  const trigger = document.querySelector("[data-global-search-open]");
  if (!trigger) return;
  const zh = document.documentElement.lang.startsWith("zh");
  const labels = zh ? {
    title: "搜索 LuxurEat", placeholder: "搜索产品、规格或服务", close: "关闭搜索",
    sizes: "常用规格", categories: "产品系列", all: "全部", filter: "筛选内容类型", clear: "清除搜索",
    empty: "没有找到相关内容", help: "试试其他产品名称、规格或更短的关键词。", retry: "重新加载",
    error: "搜索内容暂时无法加载。", count: n => `${n} 条结果`,
    types: { page: "网页", blog: "知识博客", recipe: "食谱", article: "文章", product: "产品", news: "品牌新闻", event: "展会", gallery: "画廊" },
  } : {
    title: "Search LuxurEat", placeholder: "Search products, sizes or services", close: "Close search",
    sizes: "Popular sizes", categories: "Product collections", all: "All", filter: "Filter by type", clear: "Clear search",
    empty: "No results", help: "Try a different product name, pack size or shorter keyword.", retry: "Try again",
    error: "Search is temporarily unavailable.", count: n => n === 1 ? "1 result" : `${n} results`,
    types: { page: "Page", blog: "Knowledge Blog", recipe: "Recipe", article: "Article", product: "Product", news: "Brand News", event: "Event", gallery: "Gallery" },
  };
  const indexUrl = window.LUXUREAT_WP_SEARCH || new URL(`../data/search-index-${zh ? "zh" : "en"}.json`, document.currentScript.src);
  if (!window.LUXUREAT_WP_SEARCH) indexUrl.search = new URL(document.currentScript.src).search;
  const dialog = document.createElement("dialog");
  dialog.className = "lux-search-dialog";
  dialog.id = "lux-global-search";
  dialog.tabIndex = -1;
  dialog.setAttribute("aria-labelledby", "lux-search-title");
  dialog.innerHTML = `<div class="lux-search-panel">
    <header>
      <h2 id="lux-search-title">${labels.title}</h2>
      <button type="button" class="lux-search-close" aria-label="${labels.close}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M4 4l16 16M20 4 4 20"/></svg>
      </button>
    </header>
    <div class="lux-search-field">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="10.5" cy="10.5" r="8"/><path d="m16.5 16.5 5 5"/></svg>
      <input type="search" enterkeyhint="search" autocomplete="off" aria-label="${labels.title}" placeholder="${labels.placeholder}">
      <button type="button" class="lux-search-reset" hidden aria-label="${labels.clear}">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
      </button>
    </div>
    <div class="lux-search-body">
      <div class="lux-search-suggestions" hidden>
        <section><h3>${labels.sizes}</h3><div class="lux-search-sizes"></div></section>
        <section><h3>${labels.categories}</h3><div class="lux-search-links"></div></section>
      </div>
      <div class="lux-search-summary">
        <span class="lux-search-status" role="status" aria-live="polite"></span>
        <select class="lux-search-types" aria-label="${labels.filter}" hidden></select>
      </div>
      <div class="lux-search-help" hidden>${labels.help}</div>
      <button class="lux-search-retry" type="button" hidden>${labels.retry}</button>
      <div class="lux-search-results"></div>
      <nav class="lux-search-pages" hidden></nav>
    </div>
  </div>`;
  document.body.append(dialog);
  trigger.setAttribute("aria-controls", dialog.id);
  const input = dialog.querySelector("input");
  const status = dialog.querySelector(".lux-search-status");
  const results = dialog.querySelector(".lux-search-results");
  const pages = dialog.querySelector('.lux-search-pages');
  const hrefFor = (item) => {
    if (window.LUXUREAT_WP_SEARCH || location.pathname.endsWith(".html")) return item.href;
    const prefix = zh ? "" : "/en";
    const detail = item.href.match(/^(blog|recipe|product)\.html\?(?:article|recipe|product)=([^&#]+)/);
    if (detail) return `${prefix}/${detail[1]}/${detail[2]}/`;
    const news = item.href.match(/^brand\.html#news-(.+)$/);
    if (news) return `${prefix}/news/${news[1]}/`;
    const [page, suffix = ""] = item.href.split(/(?=[#?])/);
    return `${prefix}/${page === "index.html" ? "" : `${page.replace(/\.html$/, "")}/`}${suffix}`;
  };
  const normalize = (value) => value.normalize("NFKC").toLocaleLowerCase();
  const blogDates = () => window.LUXUREAT_WP_SEARCH || location.pathname.endsWith(".html") ? Promise.resolve({}) : fetch("/luxureat-search-dates.json")
    .then((response) => response.ok ? response.json() : {}).catch(() => ({}));
  let records, preview, warming;
  const waiting = zh ? "正在搜索全文…" : "Searching the full text…";
  const request = async url => {
    const response = await (window.luxFetchProduct || fetch)(url, {cache: "no-cache"});
    if (!response.ok) throw new Error("Index unavailable");
    return response.json();
  };
  // Only warm a compact index on deliberate intent. Never replace full results
  // with a slower preview, or present a partial match count as final.
  const warm = () => {
    if (!window.LUXUREAT_WP_SEARCH || warming || records || navigator.connection?.saveData) return;
    const url = new URL(indexUrl, location.href);
    url.searchParams.set("view", "quick");
    warming = request(url).then(items => {
      if (records || failed || !Array.isArray(items)) return;
      preview = items;
      if (dialog.open) render();
    }).catch(() => { warming = undefined; });
  };
  trigger.addEventListener("pointerenter", warm);
  trigger.addEventListener("focus", warm);
  trigger.addEventListener("pointerdown", warm, {passive: true});
  let loading, failed;
  const scrollBox = dialog.querySelector(".lux-search-body");
  const filters = dialog.querySelector(".lux-search-types");
  const clear = dialog.querySelector(".lux-search-reset");
  const suggestions = dialog.querySelector(".lux-search-suggestions");
  const sizes = dialog.querySelector(".lux-search-sizes");
  const links = dialog.querySelector(".lux-search-links");
  const retry = dialog.querySelector(".lux-search-retry");
  const help = dialog.querySelector(".lux-search-help");
  const close = dialog.querySelector(".lux-search-close");
  const suggest = index => {
    const frequency = new Map();
    const collections = new Map();
    for (const item of index) {
      if (item.type === "product") {
        for (const size of luxSearchIndex(item).sizes) {
          frequency.set(size, (frequency.get(size) || 0) + 1);
        }
      } else if (item.type === "page" && item.href && item.title) {
        collections.set(new URL(hrefFor(item), location.href).pathname, item);
      }
    }
    const popular = [...frequency.keys()].sort((a, b) => frequency.get(b) - frequency.get(a))
      .slice(0, 10).sort((a, b) => Number(a.endsWith("ml")) - Number(b.endsWith("ml")) || parseFloat(a) - parseFloat(b));
    sizes.replaceChildren();
    for (const size of popular) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = size === "1000g" ? "1 kg" : size.replace(/(ml|g)$/, " $1");
      sizes.append(button);
    }
    links.replaceChildren();
    for (const path of Object.values(window.LUXUREAT_CATEGORY_PATHS || {})) {
      const item = collections.get(new URL(path, location.href).pathname);
      if (!item) continue;
      const link = document.createElement("a");
      link.textContent = item.title;
      link.href = hrefFor(item);
      links.append(link);
    }
    for (const group of [sizes, links]) group.parentElement.hidden = !group.childElementCount;
  };
  let matches = [], selected = "", currentPage = 1, pageSize = 10;
  const renderPage = (page, size) => {
    currentPage = page;
    pageSize = size;
    scrollBox.scrollTop = 0;
    results.replaceChildren();
    const fragment = document.createDocumentFragment();
    // Keep relevance and pagination intact. A collection match heads its
    // own product grid visually, with the related page links just below.
    const batch = matches.slice((page - 1) * size, page * size);
    const isTile = item => item.type === "product" && item.image;
    const compact = window.matchMedia?.("(max-width:540px), (pointer:coarse) and (max-width:1024px)")?.matches;
    if (batch[0]?.type === "page" && batch.some(isTile)) {
      batch.sort((a, b) => Number(Boolean(isTile(b))) - Number(Boolean(isTile(a))));
    }
    for (const item of batch) {
      const link = document.createElement("a");
      link.className = "lux-search-result";
      link.href = hrefFor(item);
      const meta = document.createElement("span");
      meta.className = "lux-search-result-meta";
      meta.textContent = [labels.types[item.type], item.date].filter(Boolean).join(" · ");
      const title = document.createElement("strong");
      title.textContent = item.title;
      const excerpt = document.createElement("span");
      excerpt.className = "lux-search-result-excerpt";
      excerpt.textContent = luxSearchExcerpt(item.summary ?? item.text, zh);
      if (isTile(item)) {
        const media = document.createElement("figure");
        const image = new Image();
        image.alt = "";
        image.loading = "lazy";
        image.decoding = "async";
        image.src = compact && item.imageSmall ? item.imageSmall : item.image;
        media.append(image);
        link.append(media);
        link.classList.add("has-image");
      }
      link.append(meta, title);
      if (excerpt.textContent) link.append(excerpt);
      fragment.append(link);
    }
    results.append(fragment);
  };
  const pagination = luxCreatePagination(pages, { total: () => matches.length, pageSize: 10, adjustable: false, responsive: true, scrollTarget: scrollBox, onChange: renderPage });
  let returning;
  const render = () => {
    const query = input.value.trim();
    const terms = normalize(query).split(/\s+/).filter(Boolean);
    const all = query ? luxSearchMatches(records || preview || [], terms) : [];
    const types = [...new Set(all.map(row => row.type))];
    if (records && !types.includes(selected)) selected = "";
    matches = selected ? all.filter(row => row.type === selected) : all;
    clear.hidden = !input.value;
    suggestions.hidden = !!query || !records || !(sizes.childElementCount || links.childElementCount);
    filters.hidden = types.length < 2;
    filters.replaceChildren();
    if (!filters.hidden) {
      for (const key of ["", ...types]) {
        filters.add(new Option(key ? labels.types[key] : labels.all, key, false, selected === key));
      }
    }
    retry.hidden = !failed;
    help.hidden = !records || !query || !!matches.length;
    status.textContent = failed ? labels.error : !records ? waiting : !query ? "" :
      matches.length ? labels.count(matches.length) : labels.empty;
    pages.hidden = matches.length <= 10;
    if (returning && records) {
      const saved = returning;
      returning = null;
      pagination.setPage(saved.page, saved.size);
      const group = query ? results : links;
      [...group.children].find(link => link.href === saved.href)?.focus({preventScroll: true});
      scrollBox.scrollTop = saved.top;
    } else {
      pagination.reset();
    }
  };
  // Mobile keyboards can shrink the visible viewport without resizing 100dvh.
  const viewport = window.visualViewport;
  const fitSearch = () => {
    if (!viewport || viewport.scale !== 1) return;
    dialog.style.setProperty("--lux-search-height", viewport.height + "px");
    dialog.style.setProperty("--lux-search-top", viewport.offsetTop + "px");
  };
  dialog.addEventListener("close", () => {
    viewport?.removeEventListener("resize", fitSearch);
    viewport?.removeEventListener("scroll", fitSearch);
    dialog.style.removeProperty("--lux-search-height");
    dialog.style.removeProperty("--lux-search-top");
  });
  const load = () => {
    failed = false;
    render();
    if (records || loading) return;
    loading = Promise.all([request(indexUrl), blogDates()]).then(([items, dates]) => {
      records = items.map(item => {
        const slug = item.type === "blog" && item.href.match(/^blog\.html\?article=([^&#]+)/)?.[1];
        const published = slug ? dates[`${zh ? "zh" : "en"}-academy-${slug}`] : undefined;
        return { ...item, date: published?.slice(0, 10) || item.date, sortDate: published || item.sortDate || item.date };
      });
      suggest(records);
      preview = undefined;
    }).catch(() => {
      records = warming = preview = undefined;
      failed = true;
    }).finally(() => {
      loading = undefined;
      if (dialog.open) render();
    });
  };
  const openSearch = saved => {
    if (dialog.open) return;
    returning = saved;
    input.value = saved?.query || "";
    selected = saved?.filter || "";
    // Don't bring up a touch keyboard over the shortcuts on first open.
    const focusInput = !saved && !matchMedia("(pointer:coarse)").matches;
    input.autofocus = focusInput;
    close.autofocus = !focusInput;
    dialog.showModal();
    fitSearch();
    viewport?.addEventListener("resize", fitSearch);
    viewport?.addEventListener("scroll", fitSearch);
    load();
  };
  trigger.addEventListener("click", () => openSearch());
  retry.addEventListener("click", () => {
    input.focus({preventScroll: true});
    load();
  });
  const updateQuery = () => {
    returning = null;
    selected = "";
    render();
  };
  input.addEventListener("input", updateQuery);
  clear.addEventListener("click", () => {
    input.value = "";
    updateQuery();
    input.focus({preventScroll: true});
  });
  sizes.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button) return;
    input.value = button.textContent;
    updateQuery();
    results.firstElementChild?.focus({preventScroll: true});
  });
  filters.addEventListener("change", () => {
    returning = null;
    selected = filters.value;
    render();
  });
  input.addEventListener("keydown", event => {
    if (event.isComposing) return;
    if (event.key === "Escape") { event.preventDefault(); dialog.close(); }
    if (event.key === "Enter") {
      event.preventDefault();
      if (records && matches.length === 1) results.firstElementChild.click();
      else input.blur();
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      (suggestions.hidden ? results.firstElementChild : suggestions.querySelector("button, a"))?.focus();
    }
  });
  close.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    const link = event.target.closest("a[href]");
    if (link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !event.button) {
      // The site's reader may have intercepted this link during capture.
      if (link.href.split("#")[0] !== location.href.split("#")[0]) {
        const luxSearch = {query: input.value, filter: selected, page: currentPage, size: pageSize,
          href: link.href, top: scrollBox.scrollTop};
        history.replaceState({...history.state, luxSearch}, "");
      }
      dialog.close();
    } else if (event.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    }
  });
  // Reopen only on return to this history entry, including back/forward cache.
  const resume = () => {
    const {luxSearch, ...state} = history.state || {};
    if (!luxSearch) return;
    history.replaceState(state, "");
    luxLoadProductCovers();
    openSearch(luxSearch);
  };
  window.addEventListener("pageshow", resume);
  if (document.readyState === "complete") resume();
})();
