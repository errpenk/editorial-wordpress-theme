async function initLuxReader() {
  const articles = window.LUXUREAT_ARTICLE_DATA?.articles || {};
  let recipeLoading;
  const loadRecipeData = () => {
    if (window.LUXUREAT_WP_RECIPE_INDEX) return recipeLoading ||= fetch(window.LUXUREAT_WP_RECIPE_INDEX, {cache: "no-store"}).then(response => {
      if (!response.ok) throw new Error("Recipe index unavailable");
      return response.json();
    }).then(index => {
      if (!index.articles || typeof index.articles !== "object" || Array.isArray(index.articles)) throw new Error("Invalid recipe index");
      for (const [id, article] of Object.entries(index.articles)) if (article.type !== "recipe" || article.lang !== lang || !id.startsWith(`${lang}-recipe-`)) throw new Error("Recipe index identity mismatch");
      for (const [id, article] of Object.entries(articles)) if (article.type === "recipe") delete articles[id];
      Object.assign(articles, index.articles);
      return true;
    }).catch(() => { recipeLoading = undefined; return false; });
    return Promise.resolve(false);
  };
  const events = window.LUXUREAT_EVENT_DATA?.events || [];
  const galleryItems = window.LUXUREAT_GALLERY_DATA || [];
  const brandNews = window.LUXUREAT_BRAND_NEWS || [];
  const eventMount = document.querySelector("[data-recent-events]");
  const mapMount = document.querySelector("[data-exhibition-map]");
  const newsMount = document.querySelector("[data-news-center]");
  const aboutMount = document.querySelector("[data-about-story]");
  if (aboutMount) initLuxAudienceNote();
  initLuxAboutAnchor(aboutMount);
  const recipeLibraryMount = document.querySelector("[data-recipe-library-app]");
  const entry = document.querySelector('[data-text-entry]');
  const published = Boolean(window.LUXUREAT_WP_CONTENT);
  // Blog, recipe and news detail pages are complete without a second reader.
  if (published && entry) return;
  const entryId = entry?.dataset.textEntry;
  const entryKind = entry?.dataset.textKind;
  const eventHash = (published ? location.hash : decodeURIComponent(location.hash)).replace(/^#event-/, "");
  const newsHash = !published && location.hash.startsWith("#news-") ? decodeURIComponent(location.hash.slice(6)) : entryKind === "news" ? entryId : "";
  const readerHash = !published && location.hash.startsWith("#reader-") ? decodeURIComponent(location.hash.slice(8)) : entryId;
  const triggers = document.querySelectorAll("[data-reader-open], [data-reader-archive], [data-event-open]");
  if (!entry && !triggers.length && !eventMount && !mapMount && !newsMount && !aboutMount && !recipeLibraryMount && !events.some((event) => event.id === eventHash)) return;

  const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[char]));
  const formatEmphasis = (value) => escapeHtml(value).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  const formatTitle = (value) => lang === "en"
    ? escapeHtml(value).replace(/([\u3400-\u9fff]+)/g, '<span lang="zh-CN">$1</span>')
    : escapeHtml(value);
  const shared = window.LUXUREAT_SHARED || {};
  const editorial = key => shared.copy?.[key] || "";
  const labels = () => document.documentElement.lang?.startsWith("zh")
    ? { back: "返回", close: "关闭", related: editorial("journal-related"), read: "阅读详情", archive: editorial("journal-archive") }
    : { back: "Back", close: "Close", related: editorial("journal-related"), read: "View Details", archive: editorial("journal-archive") };
  const archiveGroups = () => {
    const groups = new Map();
    for (const [id, article] of Object.entries(articles).sort(([, a], [, b]) => (a.order ?? 0) - (b.order ?? 0))) {
      if (article.type !== "story" || !article.archiveGroup) continue;
      if (!groups.has(article.archiveGroup)) groups.set(article.archiveGroup, []);
      groups.get(article.archiveGroup).push(id);
    }
    return [...groups];
  };
  const lang = document.documentElement.lang?.startsWith("zh") ? "zh" : "en";
  const requestedRecipe = new URLSearchParams(location.search).get("recipe");
  const localized = (zh, en) => lang === "zh" ? zh : en;
  const nativeHref = href => {
    if (typeof href !== "string" || !href.trim()) return "";
    try {
      const url = new URL(href, location.href);
      if (url.origin === location.origin && /^https?:$/.test(url.protocol)) return url.href;
    } catch { /* Missing and unavailable destinations have no link. */ }
    return "";
  };
  const pageHref = page => nativeHref(shared.pages?.[page]?.url);
  const detailHref = (page, hash) => {
    const url = pageHref(page);
    return url ? url.split("#")[0] + "#" + hash : "";
  };
  const eventHref = id => detailHref("brand", "event-" + encodeURIComponent(id));
  const newsLinks = new Map(brandNews.map(item => [item.id, nativeHref(item.url)]));
  const newsHref = id => newsLinks.get(id) || "";
  const safeLink = link => {
    const legacy = /^([a-z-]+)\.html([?#].*)?$/.exec(link.href);
    if (!legacy) return link;
    const [, page, suffix = ""] = legacy;
    const url = pageHref(page);
    if (!url) return null;
    const slug = /^\?(?:article|recipe|product)=([^&#]+)/.exec(suffix)?.[1];
    if (slug && page === "product") return {...link, href: detailHref(page, `product-${lang}-${slug}`)};
    if (slug && ["blog", "recipe"].includes(page)) {
      const type = page === "blog" ? "academy" : "recipe";
      const href = window.luxTextPageHref?.(`${lang}-${type}-${slug}`);
      return href ? {...link, href} : null;
    }
    return {...link, href: url + suffix};
  };
  renderLuxRecipeLibrary({recipeLibraryMount, articles, lang, nativeHref, escapeHtml});
  const localizeArchiveLabel = (value) => {
    if (!value || !/^[A-Z]+$/.test(value)) return value;
    return shared.copy?.["journal-archive-" + value.toLowerCase()] ?? value;
  };
  const loadStoryArticle = async (id) => {
    const response = await (window.luxFetchContent || fetch)(`${window.LUXUREAT_WP_CONTENT}story/${lang}/${encodeURIComponent(id)}`, {cache: "no-store"});
    if (!response.ok) throw new Error("Story request failed");
    const record = await response.json();
    const article = record.storyArticle;
    if (record.source !== id || record.lang !== lang || record.kind !== "story" || article?.source !== id || article.lang !== lang || article.type !== "story" || !Array.isArray(article.opening) || !Array.isArray(article.sections) || !Array.isArray(article.sectionMedia) || typeof article.quoteHtml !== "string") throw new Error("Story identity mismatch");
    return article;
  };
  let aboutArticle = articles[`${lang}-about`];
  const aboutRendered = aboutMount?.querySelector("[data-about-rendered]");
  if (aboutMount && !aboutRendered && window.LUXUREAT_WP_CONTENT) {
    try { aboutArticle = await loadStoryArticle(`${lang}-about`); }
    catch { aboutArticle = undefined; aboutMount.textContent = lang === "zh" ? "品牌故事暂时无法加载，请刷新重试。" : "Brand story is temporarily unavailable. Please refresh to retry."; }
  }
  renderLuxBrandPanels({
    events, brandNews, eventMount, mapMount, newsMount, lang, localized, escapeHtml,
    formatEmphasis, formatTitle, editorial, pageHref, eventHref, newsHref,
    renderEvent: id => renderEvent(id),
  });
  if (aboutMount) initLuxAboutStory({aboutMount, aboutArticle, aboutRendered, localized, escapeHtml});
  syncLuxReaderCards(articles);

  const reader = document.createElement(published ? "main" : "div");
  // Events, seasonal stories and their archive are WordPress fragments on the
  // parent page. Keep one ordinary main landmark, reusing the original list
  // when the browser traverses back. Static HTML retains its original reader.
  const parent = document.querySelector("main");
  if (published && (!parent || !["brand", "about-us"].some(page => {
    const href = pageHref(page);
    return href && new URL(href).pathname === location.pathname;
  }))) return;
  if (!published) {
  reader.className = "lux-reader";
  reader.hidden = true;
  reader.innerHTML = `
    <div class="lux-reader-backdrop" data-reader-close></div>
    <section class="lux-reader-panel" role="dialog" aria-modal="true" aria-labelledby="lux-reader-title">
      <header class="lux-reader-header">
        <div class="lux-reader-header-share" data-share-ui></div>
        <button type="button" class="lux-reader-back" data-reader-back hidden></button>
        <button type="button" class="lux-reader-close" data-reader-close></button>
      </header>
      <div class="lux-reader-body" tabindex="-1"></div>
      <div class="lux-share-qr" data-share-qr hidden role="dialog" aria-modal="true" aria-label="${lang === "zh" ? "微信分享" : "Share with WeChat"}"><div><button type="button" data-share-qr-close aria-label="${lang === "zh" ? "关闭" : "Close"}">×</button><strong data-share-qr-title></strong><div data-share-qr-image></div><p data-share-qr-help></p></div></div>
    </section>`;
  document.body.appendChild(reader);
  }

  const body = published ? reader : reader.querySelector(".lux-reader-body");
  const panel = reader?.querySelector(".lux-reader-panel");
  const backButton = reader?.querySelector("[data-reader-back]");
  const closeButtons = reader?.querySelectorAll("[data-reader-close]");
  let currentId = "";
  let readerRequest = 0;
  const stack = [];
  let restoringEntry = true;
  let returnPosition;
  const enterView = (id, push, preserveStack = false) => {
    if (push && currentId && currentId !== id) stack.push({ id: currentId, ...window.luxReaderPosition(body) });
    else if (!push && !preserveStack) stack.length = 0;
    if (restoringEntry) {
      const prior = history.state?.luxReaderTrail;
      if (prior?.id === id && Array.isArray(prior.parents)) stack.push(...prior.parents);
      restoringEntry = false;
    }
    currentId = id;
  };
  const setReaderHash = (hash, id) => {
    if (entryId === id) hash = "";
    if (location.hash !== hash) history.replaceState(history.state, "", location.pathname + location.search + hash);
  };
  const seasonalReaderIds = new Set(archiveGroups().flatMap(([, ids]) => ids));
  if (!published) window.luxInitReaderShare(reader, body, lang);
  const syncReaderTop = () => {
    panel.classList.toggle("is-at-top", body.scrollTop <= 4);
  };

  const parentTitle = document.title;
  const showPage = () => {
    const isEvent = currentId.startsWith("event:");
    const isArchive = currentId === "__archive";
    body.className = "lux-article-page";
    body.dataset.textEntry = currentId;
    body.dataset.textKind = isEvent ? "event" : isArchive ? "archive" : "story";
    const title = body.querySelector("#lux-reader-title, .lux-reader-archive-head h2");
    const nav = document.createElement("nav");
    nav.className = "lux-breadcrumb";
    nav.setAttribute("aria-label", lang === "zh" ? "面包屑导航" : "Breadcrumb");
    const link = document.createElement("a");
    link.href = location.pathname;
    link.textContent = document.querySelector('.lux-nav a.active')?.textContent || parent.querySelector("h1")?.textContent || labels().back;
    nav.append(link);
    if (title) {
      const heading = document.createElement("h1");
      heading.id = title.id || "lux-reader-title";
      heading.append(...title.childNodes);
      title.replaceWith(heading);
      const label = document.createElement("span");
      label.textContent = heading.textContent;
      label.setAttribute("aria-current", "page");
      const separator = document.createElement("span");
      separator.setAttribute("aria-hidden", "true");
      separator.textContent = "/";
      nav.append(separator, label);
      document.title = heading.textContent + " | " + parentTitle;
    }
    body.append(nav);
    if (!body.isConnected) parent.replaceWith(body);
    if (!body.querySelector(".lux-reader-loading")) {
      window.luxMountTextShare?.(body);
      body.tabIndex = -1;
      body.focus({preventScroll:true});
    }
    window.scrollTo({top:0, behavior:"instant"});
  };
  const showReader = (copy) => {
    window.luxPrepareArticle?.(body);
    if (published) return showPage();
    window.luxGroupHeading?.(body.querySelector("#lux-reader-title"));
    reader.hidden = false;
    if (entry) entry.inert = true;
    reader.querySelector("[data-share-qr]").hidden = true;
    document.body.classList.add("lux-reader-open");
    window.luxUpdateReaderBack?.(body, backButton, "reader", stack.filter(parent => parent.id !== "__archive").length);
    backButton.textContent = copy.back;
    reader.querySelector(".lux-reader-close").textContent = copy.close;
    body.focus();
    body.scrollTop = 0;
    if (!body.querySelector(".lux-reader-loading")) {
      history.replaceState({ ...history.state, luxReaderTrail: { id: currentId, parents: stack.slice() } }, "");
      if (returnPosition?.id === currentId) window.luxRestoreReaderPosition(body, returnPosition);
      returnPosition = null;
      window.luxRestoreLinkPosition?.(body);
    }
    syncReaderTop();
  };

  const showReaderLoading = (title = '', kind = 'reader') => {
    body.innerHTML = `<article class="lux-reader-loading${kind === "news" ? " is-news" : ""}"><h2 id="lux-reader-title">${escapeHtml(title)}</h2><p role="status" aria-live="polite">${lang === "zh" ? "正在加载正文…" : "Loading article…"}</p></article>`;
    showReader(labels());
  };
  const showReaderError = (title, id, kind = 'reader') => {
    const attribute = {reader:'data-reader-related', blog:'data-reader-open', news:'data-news-open'}[kind];
    body.innerHTML = `<article class="lux-reader-loading${kind === "news" ? " is-news" : ""}"><h2 id="lux-reader-title">${escapeHtml(title)}</h2><p role="alert">${lang === "zh" ? "内容暂时无法加载，请重试。" : "Content is temporarily unavailable. Please retry."}</p><button type="button" ${attribute}="${escapeHtml(id)}">${lang === "zh" ? "重试" : "Retry"}</button></article>`;
    showReader(labels());
  };
  window.luxReaderError = showReaderError;
  window.luxReaderLoading = (title, nestedId) => {
    // Save the parent scroll anchor while its content is still mounted.
    if (nestedId && currentId) enterView(nestedId, true, true);
    const request = ++readerRequest;
    showReaderLoading(title);
    return () => request === readerRequest;
  };

  const renderArchive = (push) => {
    readerRequest++;
    enterView("__archive", push, true);
    const copy = labels();
    const groups = archiveGroups();
    const allLabel = document.documentElement.lang?.startsWith("zh") ? "全部内容" : "All Collections";
    const items = groups.flatMap(([title, ids]) => ids.map((id) => ({ id, title })));
    body.innerHTML = `
      <article class="lux-reader-archive">
        <div class="lux-reader-archive-head">
          <h2>${escapeHtml(copy.archive)}</h2>
          <div class="lux-reader-archive-tabs">
            <button type="button" class="is-active" data-reader-archive-filter="all">${escapeHtml(allLabel)}</button>
            ${groups.map(([title]) => `<button type="button" data-reader-archive-filter="${escapeHtml(title)}">${escapeHtml(title)}</button>`).join("")}
          </div>
        </div>
        <div class="lux-reader-archive-grid">
          ${items.map(({ id, title }) => {
            const item = articles[id];
            return item ? `
              <button type="button" class="lux-reader-archive-card" data-reader-archive-item="${escapeHtml(id)}" data-reader-archive-category="${escapeHtml(title)}">
                <span class="lux-reader-archive-media" style="--lux-story-card-position: ${escapeHtml(item.cardPosition || "center")}">${item.imageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.imageAlt ?? item.title)}">`}<span class="lux-reader-archive-cta">${copy.read}</span></span>
                <span class="lux-reader-archive-copy"><span>${escapeHtml(item.eyebrow)}</span><strong>${escapeHtml(item.title)}</strong><small>${escapeHtml(item.meta.split("·").map((part, index) => index ? part.trim() : localizeArchiveLabel(part.trim())).filter(Boolean).join(" · "))}</small></span>
              </button>` : "";
          }).join("")}
        </div>
      </article>`;
    showReader(copy);
  };

  const renderArticle = createLuxArticleRenderer({
    articles, body, shared, editorial, localized, escapeHtml, formatTitle, pageHref,
    safeLink, localizeArchiveLabel, showReader, seasonalReaderIds,
  });
  const render = async (id, push) => {
    const request = ++readerRequest;
    let article = articles[id];
    if (!article) return;
    enterView(id, push, true);
    if (window.LUXUREAT_WP_CONTENT && ["recipe", "story"].includes(article.type)) showReaderLoading(article.title);
    if (window.LUXUREAT_WP_CONTENT && article.type === "story") {
      try {
        const current = await loadStoryArticle(id);
        if (request !== readerRequest) return;
        article = current;
      } catch {
        if (request === readerRequest) {
          body.innerHTML = `<p role="status">${lang === "zh" ? "品牌故事暂时无法加载，请稍后重试。" : "Brand story is temporarily unavailable. Please try again."}</p><button type="button" data-reader-related="${escapeHtml(id)}">${lang === "zh" ? "重试" : "Retry"}</button>`;
          showReader(labels());
        }
        return;
      }
    }
    if (window.LUXUREAT_WP_CONTENT && article.type === "recipe") {
      try {
        const response = await (window.luxFetchContent || fetch)(`${window.LUXUREAT_WP_CONTENT}recipe/${lang}/${encodeURIComponent(id)}`, {cache: "no-store"});
        if (!response.ok) throw new Error("Recipe request failed");
        const record = await response.json();
        const current = record.recipeArticle;
        if (record.source !== id || record.lang !== lang || record.kind !== "recipe" || current?.source !== id || current.lang !== lang || current.type !== "recipe" || typeof current.bodySlots?.extraHtml !== "string" || !["ingredients", "steps", "nutrition"].every(key => Array.isArray(current.bodySlots[key]))) throw new Error("Recipe identity mismatch");
        if (request !== readerRequest) return;
        current.imageHtml = record.imageHtml || '';
        article = current;
        articles[id] = current;
      } catch {
        if (request === readerRequest) showReaderError(article.title, id);
        return;
      }
    }
    if (request !== readerRequest) return;
    setReaderHash(`#reader-${id}`, id);
    const copy = labels();
    if (id.startsWith(lang + "-academy-")) {
      const index = window.LUXUREAT_ACADEMY_DATA?.articles || articles;
      article = {...article, related: luxBlogRecommendations(article, index, returnPosition?.id === id)};
    }
    renderArticle(article, id, copy);
  };

  const {eventView, newsView} = createLuxBrandViews({
    body, events, brandNews, galleryItems, lang, escapeHtml, formatTitle,
    formatEmphasis, editorial, detailHref, eventHref, newsHref,
  });
  const renderEvent = async (id, push = false, preserveStack = false) => {
    const request = ++readerRequest;
    enterView(`event:${id}`, push, preserveStack);
    let event = events.find((item) => item.id === id);
    if (window.LUXUREAT_WP_CONTENT) showReaderLoading(event?.[lang]?.articleTitle);
    if (window.LUXUREAT_WP_CONTENT) {
      try {
        const response = await (window.luxFetchContent || fetch)(`${window.LUXUREAT_WP_CONTENT}event/${lang}/${encodeURIComponent(id)}`, {cache: "no-store"});
        if (!response.ok) throw new Error("Event request failed");
        const record = await response.json();
        if (record.source !== id || record.lang !== lang || record.kind !== "event" || record.event?.id !== id || !record.event[lang] || typeof record.cmsHtml !== "string") throw new Error("Event identity mismatch");
        if (request !== readerRequest) return;
        event = {...record.event, cmsHtml: record.cmsHtml};
      } catch {
        if (request === readerRequest) {
          body.innerHTML = `<p role="status">${lang === "zh" ? "活动内容暂时无法加载，请稍后重试。" : "Event content is temporarily unavailable. Please try again."}</p><button type="button" data-event-open="${escapeHtml(id)}">${lang === "zh" ? "重试" : "Retry"}</button>`;
          showReader(labels());
        }
        return;
      }
    }
    if (request !== readerRequest || !event?.[lang]) return;
    eventView(event, id);
    history.replaceState(history.state, "", `#event-${encodeURIComponent(id)}`);
    showReader(labels());
  };

  const renderBrandNews = async (id, push = false, preserveStack = false) => {
    const request = ++readerRequest;
    const item = brandNews.find((story) => story.id === id);
    const article = item?.[lang];
    if (!item || !article) return;
    enterView(`news:${id}`, push, preserveStack);
    if (window.LUXUREAT_WP_CONTENT) showReaderLoading(article.title, "news");
    if (window.LUXUREAT_WP_CONTENT) {
      try {
        const response = await (window.luxFetchContent || fetch)(`${window.LUXUREAT_WP_CONTENT}news/${lang}/${encodeURIComponent(id)}`, { cache: "no-store" });
        if (!response.ok) throw new Error("News request failed");
        const record = await response.json();
        if (record.source !== id || record.lang !== lang || record.kind !== "news" || typeof record.cmsHtml !== "string") throw new Error("News identity mismatch");
        if (request !== readerRequest) return;
        window.LUXUREAT_CMS ||= {};
        window.LUXUREAT_CMS.news ||= {};
        window.LUXUREAT_CMS.news[`${id}:${lang}`] = record;
        Object.assign(article, { title: record.title, intro: record.intro, date: record.displayDate, category: record.category, author: record.author, source: record.sourceLabel, sourceUrl: record.sourceUrl });
        item.cardImage = record.cardImage;
        item.imageHtml = record.imageHtml || '';
      } catch {
        if (request !== readerRequest) return;
        showReaderError(article.title, id, "news");
        return;
      }
    }
    if (request !== readerRequest) return;
    newsView(item, id, preserveStack || returnPosition?.id === "news:" + id);
    setReaderHash(`#news-${encodeURIComponent(id)}`, id);
    showReader(labels());
  };

  const open = (id, nested = false) => {
    if (nested && currentId) return render(id, true);
    stack.length = 0;
    currentId = "";
    render(id, false);
  };
  const close = () => {
    readerRequest++;
    reader.hidden = true;
    document.body.classList.remove("lux-reader-open");
    body.innerHTML = "";
    body.scrollTop = 0;
    stack.length = 0;
    currentId = "";
    backButton.hidden = true;
    if (location.hash.startsWith("#event-") || location.hash.startsWith("#news-") || location.hash.startsWith("#reader-")) history.replaceState(null, "", `${location.pathname}${location.search}`);
  };

  const imageLightbox = document.createElement("dialog");
  imageLightbox.className = "lux-about-lightbox";
  imageLightbox.innerHTML = `<div class="lux-image-lightbox-frame"><button type="button" data-reader-lightbox-close aria-label="${lang === "zh" ? "关闭大图" : "Close full-size image"}"><svg class="lux-lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12"/><path d="m6 6 12 12"/></svg></button><img alt=""></div>`;
  document.body.appendChild(imageLightbox);

  if (!published) document.addEventListener("click", (event) => {
    const newsTrigger = event.target.closest("[data-news-open]");
    if (newsTrigger) {
      event.preventDefault();
      renderBrandNews(newsTrigger.dataset.newsOpen, !reader.hidden && reader.contains(newsTrigger));
      return;
    }
    const eventTrigger = event.target.closest("[data-event-open]");
    if (eventTrigger) {
      event.preventDefault();
      renderEvent(eventTrigger.dataset.eventOpen, !reader.hidden && reader.contains(eventTrigger));
      return;
    }
    const archive = event.target.closest("[data-reader-archive]");
    if (archive) {
      event.preventDefault();
      stack.length = 0;
      currentId = "";
      renderArchive(false);
      return;
    }
    const trigger = event.target.closest("[data-reader-open]") || event.target.closest(".lux-reader-media")?.querySelector("[data-reader-open]");
    if (!trigger || !articles[trigger.dataset.readerOpen]) return;
    event.preventDefault();
    open(trigger.dataset.readerOpen, reader.contains(trigger));
  });
  body.addEventListener("click", (event) => {
    if (event.defaultPrevented) return;
    const tocLink = event.target.closest('.lux-reader-toc a[href^="#"]');
    if (tocLink && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      const section = tocLink.hash && body.querySelector("#" + CSS.escape(tocLink.hash.slice(1)));
      if (section) { event.preventDefault(); section.scrollIntoView({ block: "start" }); }
      return;
    }
    const collection = event.target.closest('a[href$="#tartare"]');
    if (collection && collection.origin === location.origin && collection.pathname === location.pathname &&
        !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) close();
    const imageTrigger = event.target.closest("[data-reader-image]");
    if (imageTrigger) {
      const image = imageLightbox.querySelector("img");
      image.src = imageTrigger.dataset.readerImage;
      image.alt = imageTrigger.querySelector("img")?.alt || "";
      luxShowMediaDialog(imageLightbox);
      return;
    }
    if (published && event.target.closest("button[data-reader-related],button[data-event-open]")) {
      openFragment();
      return;
    }
    const archived = !published && event.target.closest("[data-reader-archive-item]");
    if (archived) {
      render(archived.dataset.readerArchiveItem, true);
      return;
    }
    const related = event.target.closest("[data-reader-related]");
    if (!published && related) render(related.dataset.readerRelated, true);
    const archiveFilter = event.target.closest("[data-reader-archive-filter]");
    if (archiveFilter) {
      const filter = archiveFilter.dataset.readerArchiveFilter || "all";
      body.querySelectorAll("[data-reader-archive-filter]").forEach((button) => {
        button.classList.toggle("is-active", button === archiveFilter);
      });
      body.querySelectorAll("[data-reader-archive-category]").forEach((card) => {
        card.hidden = filter !== "all" && card.dataset.readerArchiveCategory !== filter;
      });
    }
  });
  imageLightbox.addEventListener("click", (event) => {
    if (event.target === imageLightbox || event.target.closest("[data-reader-lightbox-close]")) imageLightbox.close();
  });
  function openFragment() {
    readerRequest++;
    currentId = "";
    let hash;
    try { hash = decodeURIComponent(location.hash); } catch { hash = ""; }
    if (hash === "#archive" && aboutMount) return renderArchive(false);
    if (/^#event-[a-z0-9-]+$/.test(hash) && eventMount) return renderEvent(hash.slice(7));
    const story = hash.startsWith("#reader-") && hash.slice(8);
    if (aboutMount && articles[story]?.type === "story") return render(story, false);
    if (!body.isConnected) return;
    body.replaceWith(parent);
    document.title = parentTitle;
    const target = document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView();
    else window.scrollTo({top:history.state?.luxListY || 0,behavior:"instant"});
  }
  if (published) {
    parent.addEventListener("click", event => {
      if (event.target.closest("[data-reader-open], [data-reader-archive], [data-event-open], .lux-reader-media")) {
        history.replaceState({...history.state, luxListY:scrollY}, "");
      }
    });
    window.addEventListener("hashchange", openFragment);
    openFragment();
    return;
  }
  body.addEventListener("scroll", syncReaderTop, { passive: true });
  backButton.addEventListener("click", () => {
    const previous = stack.pop();
    if (!previous) { window.luxCloseLinkedPage?.("reader"); return; }
    returnPosition = previous;
    if (previous.id === "__archive") renderArchive(false);
    else if (previous.id.startsWith("event:")) renderEvent(previous.id.slice(6), false, true);
    else if (previous.id.startsWith("news:")) renderBrandNews(previous.id.slice(5), false, true);
    else if (previous.id.includes("-academy-") && window.luxLoadAcademyArticle) {
      const request = ++readerRequest;
      window.luxLoadAcademyArticle(previous.id).then(ready => {
        if (request !== readerRequest) return;
        if (ready) render(previous.id, false);
        else showReaderError("", previous.id, "blog");
      });
    } else render(previous.id, false);
  });
  const dismiss = () => {
    if (window.luxCloseLinkedPage?.("reader")) return;
    const parent = entry?.querySelector(".lux-breadcrumb a")?.href;
    if (parent) location.replace(parent);
    else close();
  };
  closeButtons.forEach((button) => button.addEventListener("click", dismiss));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || imageLightbox.open) return;
    if (reader.hidden) readerRequest++;
    else dismiss();
  });
  window.luxOpenTextFragment = (hash, nested) => {
    if (hash.startsWith("#news-") && brandNews.some(story => story.id === hash.slice(6))) {
      renderBrandNews(hash.slice(6), nested);
      return true;
    }
    if (hash.startsWith("#event-") && events.some(event => event.id === hash.slice(7))) {
      renderEvent(hash.slice(7), nested);
      return true;
    }
    if (!hash.startsWith("#reader-")) return false;
    const id = hash.slice(8);
    if (id.includes("-academy-") && window.luxLoadAcademyArticle) {
      const request = ++readerRequest;
      window.luxLoadAcademyArticle(id).then(ready => {
        if (request !== readerRequest) return;
        if (ready) open(id, nested);
        else showReaderError("", id, "blog");
      });
    } else if (!articles[id] && id.startsWith(lang + "-recipe-")) {
      const request = ++readerRequest;
      loadRecipeData().then(ready => {
        if (request !== readerRequest) return;
        if (ready && articles[id]) open(id, nested);
        else showReaderError("", id);
      });
    } else if (articles[id]) open(id, nested);
    else return false;
    return true;
  };
  window.luxOpenReader = open;
  window.luxReaderReady = true;
  if (location.hash === "#archive") renderArchive(false);
  else if (!document.body.classList.contains("lux-gallery-page") && events.some((event) => event.id === eventHash)) renderEvent(eventHash);
  else if (window.LUXUREAT_WP_CONTENT && location.hash.startsWith("#event-") && !document.body.classList.contains("lux-gallery-page")) renderEvent(eventHash);
  else if ((!location.hash || location.hash.startsWith("#news-")) && brandNews.some((story) => story.id === newsHash)) renderBrandNews(newsHash);
  else if (articles[readerHash]) open(readerHash);
  else if (requestedRecipe && articles[`${lang}-recipe-${requestedRecipe}`]) open(`${lang}-recipe-${requestedRecipe}`);
}


if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initLuxReader, { once: true });
else initLuxReader();
