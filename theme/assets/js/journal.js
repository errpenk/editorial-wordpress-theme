const luxJournalAssetBase = new URL("../", document.currentScript?.src || location.href);
const luxJournalAsset = (path) => new URL(path, luxJournalAssetBase).href;
const luxJournalScriptUrl = new URL(document.currentScript?.src || location.href);
const luxJournalAssetVersion = luxJournalScriptUrl.searchParams.get("ver") || luxJournalScriptUrl.searchParams.get("v") || "1";

// Enhance the existing WordPress note in place, retaining its original links.
function initLuxAudienceNote() {
  const note = document.querySelector("#consumer-needs .lux-product-characteristics-note");
  const label = note?.querySelector(":scope > strong");
  if (!label?.textContent.trim() || !note.querySelector(":scope > p") || note.querySelector("details")) return;
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.append(label);
  details.append(summary, ...note.childNodes);
  note.append(details);
}

function initLuxAboutAnchor(root) {
  if (!root || !location.hash || !("ResizeObserver" in window)) return;
  const hash = location.hash;
  let target;
  try { target = document.getElementById(decodeURIComponent(hash.slice(1))); }
  catch { return; }
  if (!target || !(root.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING)) return;
  const controller = new AbortController();
  const observer = new ResizeObserver(() => {
    if (location.hash !== hash || !target.isConnected) { stop(); return; }
    target.scrollIntoView({behavior: "instant", block: "start"});
  });
  const stop = () => { observer.disconnect(); controller.abort(); };
  for (const type of ["wheel", "touchstart", "pointerdown", "keydown", "hashchange"]) {
    window.addEventListener(type, stop, {once: true, passive: true, signal: controller.signal});
  }
  observer.observe(root);
}

// A fresh draw on open. Keep the same slugs on a language switch and on Back.
const luxBlogDraws = new Map();
function luxBlogRecommendations(article, index, returning) {
  const {slug, topic, lang} = article;
  if (!slug || !topic || !lang) return [];
  const prefix = lang + "-academy-";
  const candidates = Object.keys(index).filter(key => {
    const item = index[key];
    return item?.slug && item.lang === lang && key === prefix + item.slug && item.slug !== slug &&
      (item.topic === topic || item.additionalSeries === topic);
  }).map(key => index[key].slug);
  return luxDrawThree("lux-blog-draw:" + slug, candidates, lang, returning).map(s => prefix + s);
}

function luxDrawThree(key, candidates, lang, returning) {
  let prior = luxBlogDraws.get(key);
  try { prior ||= JSON.parse(sessionStorage.getItem(key)); } catch {}
  const count = Math.min(3, candidates.length);
  const valid = Array.isArray(prior?.items) && prior.items.length === count &&
    new Set(prior.items).size === count && prior.items.every(s => candidates.includes(s));
  let items;
  if (valid && (returning || prior.lang !== lang)) items = prior.items;
  else {
    for (let i = 0; i < count; i++) {
      const j = i + Math.floor(Math.random() * (candidates.length - i));
      [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
    }
    items = candidates.slice(0, count);
    if (valid && count > 1 && items.every((s,i) => prior.items[i] === s)) items.push(items.shift());
  }
  const draw = {lang, items};
  luxBlogDraws.set(key, draw);
  try { sessionStorage.setItem(key, JSON.stringify(draw)); } catch {}
  return items;
}


async function initLuxReader() {
  const articleData = window.LUXUREAT_ARTICLE_DATA || {};
  window.luxResponsiveData?.(articleData);
  window.luxResponsiveData?.(window.LUXUREAT_EVENT_DATA);
  const articles = articleData.articles || {};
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
  if (!entry && !Object.keys(articles).length && !events.length) return;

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
  const renderRecipeLibrary = () => {
    if (!recipeLibraryMount) return;
    const copy = lang === "zh"
      ? { region: "参考地区", ingredient: "核心原料", allRegions: "全部地区", allIngredients: "全部原料", clear: "清空筛选", count: "份食谱", read: "阅读详情", empty: "没有符合当前条件的食谱" }
      : { region: "Reference region", ingredient: "Core ingredient", allRegions: "All regions", allIngredients: "All ingredients", clear: "Clear filters", count: "recipes", read: "View Details", empty: "No recipes match these filters" };
    const {ingredients: ingredientNames = {}, regions: regionNames = {}} = window.LUXUREAT_SHARED?.recipeFilters || {};
    const ingredientGroups = [
      ["olive-oil", /橄榄油|olive oil|extra-virgin/i],
      ["truffle", /松露|truffle/i],
      ["caviar", /鱼子酱|caviar/i],
      ["pasta", /意面|面粉|披萨|spaghetti|pasta|flour|pizza|ravioli|tagliolini/i],
      ["rice", /卡纳罗利米|烩饭|rice|risotto|carnaroli/i],
      ["egg", /鸡蛋|蛋黄|蛋白|egg/i],
      ["mushroom", /蘑菇|香菇|牛肝菌|mushroom|porcini/i],
      ["seafood", /虾|扇贝|鱼|shrimp|prawn|scallop|fish|caviar/i],
      ["dairy", /牛奶|奶油|奶酪|黄油|马斯卡彭|milk|cream|cheese|butter|mascarpone|mozzarella/i],
      ["vegetable", /番茄|茴香|橙子|西葫芦|胡萝卜|西芹|甜椒|tomato|fennel|orange|courgette|zucchini|carrot|celery|pepper/i],
      ["meat", /鸡(?!蛋)|羊|chicken|lamb/i],
    ];
    const regionGroups = [
      ["piedmont", /皮埃蒙特|piedmont/i],
      ["lombardy", /伦巴第|lombardy/i],
      ["liguria", /利古里亚|ligurian/i],
      ["veneto", /威尼斯|威尼托|venetian|veneto/i],
      ["tuscany", /托斯卡纳|tuscany/i],
      ["umbria", /翁布里亚|瓦尔内里纳|umbria|valnerina/i],
      ["lazio", /拉齐奥|lazio/i],
      ["campania", /坎帕尼亚|那不勒斯|campania|naples/i],
      ["sicily", /西西里|sicily/i],
      ["north", /意大利北部|northern italian/i],
      ["central", /意大利中部|central italy/i],
      ["south", /意大利南部|southern italy/i],
      ["italy", /./],
    ];
    const recipeRegions = (value = "") => {
      const specific = regionGroups.slice(0, 9).filter(([, pattern]) => pattern.test(value)).map(([key]) => key);
      if (specific.length) return specific;
      return [regionGroups.slice(9).find(([, pattern]) => pattern.test(value))?.[0] || "italy"];
    };
    const recipes = Object.entries(articles)
      .filter(([, article]) => article.type === "recipe" && article.lang === lang && article.recipe && nativeHref(article.url))
      .map(([id, article]) => {
        const searchable = [article.title, article.recipe.ingredients.join(" "), article.recipe.products || ""].join(" ");
        return { id, article, regions: recipeRegions(article.recipe.region), ingredients: ingredientGroups.filter(([key, pattern]) => ingredientNames[key] && pattern.test(searchable)).map(([key]) => key) };
      });
    const regions = regionGroups.filter(([key]) => regionNames[key] && recipes.some((recipe) => recipe.regions.includes(key)));
    const usedIngredients = ingredientGroups.filter(([key]) => recipes.some((recipe) => recipe.ingredients.includes(key)));
    recipeLibraryMount.innerHTML = `
      <div class="lux-recipe-library-controls">
        <label><span>${copy.region}</span><select data-recipe-region><option value="">${copy.allRegions}</option>${regions.map(([key]) => `<option value="${key}">${escapeHtml(regionNames[key])}</option>`).join("")}</select></label>
        <label><span>${copy.ingredient}</span><select data-recipe-ingredient><option value="">${copy.allIngredients}</option>${usedIngredients.map(([key]) => `<option value="${key}">${escapeHtml(ingredientNames[key])}</option>`).join("")}</select></label>
        <button type="button" data-recipe-clear>${copy.clear}</button>
        <p aria-live="polite" data-recipe-count></p>
      </div>
      <div class="lux-recipe-library-grid" data-recipe-grid></div>
      <p class="lux-recipe-library-empty" data-recipe-empty hidden>${copy.empty}</p>`;
    const regionSelect = recipeLibraryMount.querySelector("[data-recipe-region]");
    const ingredientSelect = recipeLibraryMount.querySelector("[data-recipe-ingredient]");
    const grid = recipeLibraryMount.querySelector("[data-recipe-grid]");
    const count = recipeLibraryMount.querySelector("[data-recipe-count]");
    const empty = recipeLibraryMount.querySelector("[data-recipe-empty]");
    const update = () => {
      const filtered = recipes.filter(({ regions, ingredients }) => (!regionSelect.value || regions.includes(regionSelect.value)) && (!ingredientSelect.value || ingredients.includes(ingredientSelect.value)));
      grid.innerHTML = filtered.map(({ id, article, ingredients }) => {
        const href = nativeHref(article.url);
        if (!href) return "";
        return `
        <a href="${escapeHtml(href)}" class="lux-recipe-library-card" data-reader-open="${escapeHtml(id)}">
          <span class="lux-recipe-library-media"><img loading="lazy" decoding="async" src="${escapeHtml(window.luxImageSource(article.image, true))}" alt="${escapeHtml(article.imageAlt ?? article.title)}"><span class="lux-reader-cta">${copy.read}</span></span>
          <span class="lux-recipe-library-copy"><small>${escapeHtml(article.recipe.region || article.eyebrow)}</small><strong>${escapeHtml(article.title)}</strong><span>${escapeHtml(article.recipe.time)} · ${escapeHtml(article.recipe.difficulty)}</span><span class="lux-recipe-library-tags">${ingredients.map((key) => `<i>${escapeHtml(ingredientNames[key])}</i>`).join("")}</span></span>
        </a>`;
      }).join("");
      count.textContent = `${filtered.length} ${copy.count}`;
      empty.hidden = filtered.length > 0;
    };
    if (window.luxReadingList) {
      regionSelect.value = window.luxReadingList.region || "";
      ingredientSelect.value = window.luxReadingList.ingredient || "";
    }
    regionSelect.addEventListener("change", update);
    ingredientSelect.addEventListener("change", update);
    recipeLibraryMount.querySelector("[data-recipe-clear]").addEventListener("click", () => { regionSelect.value = ""; ingredientSelect.value = ""; update(); regionSelect.focus(); });
    update();
  };
  renderRecipeLibrary();
  const localizeArchiveLabel = (value) => {
    if (!value || !/^[A-Z]+$/.test(value)) return value;
    return shared.copy?.["journal-archive-" + value.toLowerCase()] ?? value;
  };
  const panelFields = (mount, key) => {
    const fields = window.LUXUREAT_PAGE_PANELS?.[key];
    return {
      title: mount?.dataset.title ?? fields?.title ?? mount?.getAttribute("aria-label") ?? "",
      kicker: mount?.dataset.kicker ?? fields?.kicker ?? "",
      intro: mount?.dataset.intro ?? fields?.intro ?? "",
    };
  };
  const eventLabels = {...panelFields(eventMount, "events"), read: localized("查看详情", "View details")};
  const newsLabels = {...panelFields(newsMount, "news"), read: localized("阅读详情", "Read more")};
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
  const aboutLabels = {
    view: localized("查看大图", "View Full Size"), previous: localized("查看上一张图片", "View previous image"),
    next: localized("查看下一张图片", "View next image"), slide: localized("左右滑动查看", "Slide left or right"),
    close: localized("关闭", "Close"), portrait: aboutArticle?.imageAlt,
    ...aboutArticle?.aboutPresentation?.labels,
  };
  const loadLeaflet = () => {
    if (window.L) return Promise.resolve(window.L);
    if (!document.querySelector('link[data-lux-leaflet]')) {
      const stylesheet = document.createElement("link");
      stylesheet.rel = "stylesheet";
      stylesheet.href = luxJournalAsset("vendor/leaflet/leaflet.css");
      stylesheet.dataset.luxLeaflet = "";
      document.head.append(stylesheet);
    }
    return new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-lux-leaflet]');
      if (existing) {
        existing.addEventListener("load", () => resolve(window.L), { once: true });
        existing.addEventListener("error", reject, { once: true });
        return;
      }
      const script = document.createElement("script");
      script.src = luxJournalAsset("vendor/leaflet/leaflet.js");
      script.dataset.luxLeaflet = "";
      script.addEventListener("load", () => resolve(window.L), { once: true });
      script.addEventListener("error", reject, { once: true });
      document.head.append(script);
    });
  };

  const storyArrow = '<svg class="lux-lucide" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 12h16m-7-7 7 7-7 7"/></svg>';
  const renderRecentEvents = () => {
    if (!eventMount || !pageHref("brand")) return;
    const { active: latest, past } = window.LUXUREAT_EVENT_UTILS.groupBrandEvents(events);
    eventMount.innerHTML = `
      <div class="lux-recent-events-inner">
        <header class="lux-recent-events-head">
          <span>${escapeHtml(eventLabels.kicker)}</span>
          <h2>${escapeHtml(eventLabels.title)}</h2>
        </header>
        <div class="lux-recent-events-latest">
          ${latest.map((event) => {
            const copy = event[lang];
            const card = event.cardImageHtml && event.cardImageMobile
              ? `<picture><source media="(max-width: 480px)" srcset="${escapeHtml(event.cardImageMobile)}">${event.cardImageHtml}</picture>`
              : event.cardImageHtml;
            return copy ? `<a href="${escapeHtml(eventHref(event.id))}" class="lux-event-card" data-event-open="${escapeHtml(event.id)}">
              ${card || `<img loading="lazy" decoding="async" src="${escapeHtml(window.luxImageSource(event.brandCardImage || event.cardImage || event.image, true))}" alt="${escapeHtml(event.imageAlt ?? (copy.cardTitle || copy.articleTitle))}">`}
              <span class="lux-event-card-copy">
                <small>${escapeHtml(copy.dateIso)} · ${escapeHtml(copy.city)}</small>
                <strong>${formatTitle(copy.cardTitle || copy.articleTitle)}</strong>
                <span>${formatEmphasis(copy.cardIntro || copy.intro)}</span>
                <span class="lux-narrative-link">${eventLabels.read}${storyArrow}</span>
              </span>
            </a>` : "";
          }).join("")}
        </div>
        ${past.length ? `<div class="lux-past-events">
          <div class="lux-past-events-grid">${past.map((event) => {
            const copy = event[lang];
            return `<a href="${escapeHtml(eventHref(event.id))}" class="lux-event-card" data-event-open="${escapeHtml(event.id)}">${event.cardImageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(event.brandCardImage || event.cardImage || event.image)}" alt="${escapeHtml(event.imageAlt ?? (copy.cardTitle || copy.articleTitle))}">`}<span class="lux-event-card-copy"><small>${escapeHtml(copy.dateIso)} · ${escapeHtml(copy.city)}</small><strong>${formatTitle(copy.cardTitle || copy.articleTitle)}</strong></span></a>`;
          }).join("")}</div>
        </div>` : ""}
      </div>`;
  };
  renderRecentEvents();

  const renderExhibitionMap = () => {
    if (!mapMount || !pageHref("brand")) return;
    const mapLabels = {
      ...panelFields(mapMount, "map"),
      upcoming: editorial("event-map-upcoming"), ended: editorial("event-map-ended"), detail: localized("查看详情", "View details"),
      reset: editorial("event-map-reset"),
      unavailable: localized("地图暂时无法加载，请稍后重试。", "The map is temporarily unavailable. Please try again shortly."),
    };
    const mappedEvents = events.filter((event) => Array.isArray(event.coordinates)).map((event) => ({
      ...event,
      isEnded: window.LUXUREAT_EVENT_UTILS.getEventStatus(event) === "past",
    }));
    const groups = [...mappedEvents.reduce((result, event) => {
      const key = event.coordinates.join(",");
      const group = result.get(key) || { coordinates: event.coordinates, events: [] };
      group.events.push(event);
      result.set(key, group);
      return result;
    }, new Map()).values()];
    const details = (group) => group.events.map((event) => {
      const copy = event[lang];
      const image = event.cardImage || event.previewImage || event.image;
      return `<article style="--lux-map-event-image:url('${escapeHtml(image)}')"><small class="${event.isEnded ? "is-ended" : "is-upcoming"}">${escapeHtml(event.isEnded ? mapLabels.ended : mapLabels.upcoming)}</small><strong>${escapeHtml(copy.articleTitle)}</strong><span>${escapeHtml(copy.date)} · ${escapeHtml(copy.city)}</span><button type="button" data-event-open="${escapeHtml(event.id)}">${mapLabels.detail}</button></article>`;
    }).join("");

    mapMount.innerHTML = `<div class="lux-exhibition-map-head"><span>${escapeHtml(mapLabels.kicker)}</span><h2>${escapeHtml(mapLabels.title)}</h2><p>${escapeHtml(mapLabels.intro)}</p><div><span><i class="is-upcoming"></i>${escapeHtml(mapLabels.upcoming)}</span><span><i class="is-ended"></i>${escapeHtml(mapLabels.ended)}</span></div></div><div class="lux-amap-shell"><div class="lux-amap-canvas" data-osm-map role="application" aria-label="${escapeHtml(mapLabels.title)}"></div><button type="button" class="lux-map-reset" data-map-reset aria-label="${escapeHtml(mapLabels.reset)}" title="${escapeHtml(mapLabels.reset)}"><svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8"></circle><path d="M12 2v2"></path><path d="M12 20v2"></path><path d="m4.93 4.93 1.42 1.42"></path><path d="m17.66 17.66 1.41 1.41"></path><path d="M2 12h2"></path><path d="M20 12h2"></path><path d="m6.34 17.66-1.41 1.41"></path><path d="m19.07 4.93-1.41 1.41"></path><circle cx="12" cy="12" r="2"></circle></svg></button><div class="lux-map-popover" data-map-popover hidden></div></div>`;

    const popover = mapMount.querySelector("[data-map-popover]");
    const mapCanvas = mapMount.querySelector("[data-osm-map]");
    const chinaBounds = [[18, 73], [54, 135]];
    let hideTimer;
    const showGroup = (group) => {
      clearTimeout(hideTimer);
      popover.innerHTML = details(group);
      popover.hidden = false;
    };
    const hideGroup = () => {
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => { popover.hidden = true; }, 480);
    };
    popover.addEventListener("mouseenter", () => clearTimeout(hideTimer));
    popover.addEventListener("mouseleave", hideGroup);

    loadLeaflet().then((L) => {
      const map = L.map(mapCanvas, {
        minZoom: 3,
        maxZoom: 18,
        zoomControl: true,
        worldCopyJump: false,
        scrollWheelZoom: false,
        touchZoom: false,
        doubleClickZoom: false,
        boxZoom: false,
        keyboard: false,
      });
      map.attributionControl.setPrefix(false);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      }).addTo(map);
      // Centre the shorter desktop map between Shanghai and Guangzhou.
      const desktop = matchMedia("(min-width: 768px)");
      const resetView = () => desktop.matches
        ? map.setView([27.2, 117.5], 5)
        : map.fitBounds(chinaBounds, { padding: [24, 24], animate: true });
      resetView();
      desktop.addEventListener("change", () => {
        map.invalidateSize();
        resetView();
      });
      groups.forEach((group) => {
        const ended = group.events.every((event) => event.isEnded);
        const city = group.events.map((event) => event[lang].city).filter((value, index, values) => values.indexOf(value) === index).join("、");
        const icon = L.divIcon({
          className: "lux-osm-marker-wrap",
          html: `<span class="lux-osm-marker ${ended ? "is-ended" : "is-upcoming"}"><span>${group.events.length}</span></span>`,
          iconSize: [40, 48],
          iconAnchor: [20, 44],
        });
        const marker = L.marker([group.coordinates[1], group.coordinates[0]], { icon, title: city, keyboard: true }).addTo(map);
        marker.on("mouseover", () => showGroup(group));
        marker.on("mouseout", hideGroup);
        marker.on("click", () => {
          showGroup(group);
          renderEvent(group.events[0].id);
        });
        const markerElement = marker.getElement();
        markerElement?.addEventListener("mouseenter", () => showGroup(group));
        markerElement?.addEventListener("mouseleave", hideGroup);
        markerElement?.addEventListener("focus", () => showGroup(group));
        markerElement?.addEventListener("blur", hideGroup);
      });
      mapMount.querySelector("[data-map-reset]").addEventListener("click", resetView);
    }).catch(() => {
      mapCanvas.classList.add("is-unavailable");
      mapCanvas.textContent = mapLabels.unavailable;
    });
  };
  renderExhibitionMap();

  const renderNewsCenter = () => {
    if (!newsMount) return;
    const stories = brandNews
      .filter((item) => item[lang] && newsHref(item.id))
      .sort((a, b) => window.LUXUREAT_WP_CONTENT ? 0 : b.date.localeCompare(a.date));
    newsMount.innerHTML = `
      <div class="lux-recent-events-inner">
        <header class="lux-recent-events-head"><span>${escapeHtml(newsLabels.kicker)}</span><h2>${escapeHtml(newsLabels.title)}</h2></header>
        <div class="lux-news-grid">
          ${stories.map((item, index) => {
            const story = item[lang];
            return `<a href="${escapeHtml(newsHref(item.id))}" class="lux-event-card lux-news-card${index === 0 ? " lux-news-feature" : ""}" data-news-open="${escapeHtml(item.id)}">
            <img loading="lazy" decoding="async" ${item.imageSrcset ? `srcset="${escapeHtml(item.imageSrcset)}" sizes="auto, (max-width: 767px) 100vw, 600px"` : ""} src="${escapeHtml(window.luxImageSource(item.cardImage, true))}" alt="${escapeHtml(item.imageAlt ?? story.title)}">
            <span class="lux-event-card-copy">
              <small>${escapeHtml(story.date)} · ${escapeHtml(story.category)}</small>
              <strong>${escapeHtml(story.title)}</strong>
              <span>${escapeHtml(story.intro)}</span>
              <span class="lux-narrative-link">${escapeHtml(newsLabels.read)}${storyArrow}</span>
            </span>
          </a>`;
          }).join("")}
        </div>
      </div>`;
    const grid = newsMount.querySelector(".lux-news-grid");
    const cards = [...grid.children];
    const pageNav = document.createElement("nav");
    grid.after(pageNav);
    const pagination = luxCreatePagination(pageNav, { total: () => cards.length, pageSize: window.luxReadingList?.size || 6, scrollTarget: newsMount, onChange: (page, size) => {
      const start = (page - 1) * size;
      cards.forEach((card, index) => { card.hidden = index < start || index >= start + size; });
    } });
    if (window.luxReadingList?.page) pagination.setPage(window.luxReadingList.page);
  };
  renderNewsCenter();

  const renderAboutStory = () => {
    if (!aboutMount || aboutRendered || !aboutArticle) return;
    const [titleBrand, ...titleRest] = aboutArticle.title.split("｜");
    const paragraphs = (content) => content.map((paragraph) => paragraph?.type === "html" ? paragraph.html : `<p>${escapeHtml(paragraph)}</p>`).join("");
    const dividerMedia = aboutArticle.aboutPresentation?.divider;
    const tour = aboutArticle.aboutPresentation?.tour;
    const sectionHtml = aboutArticle.sections.map(([heading, content, headingHtml], index) => {
      const media = aboutArticle.sectionMedia[index] || [];
      const figures = media.map((item) => `<figure>
        <button type="button" class="lux-about-image-button" data-about-image="${escapeHtml(item.src)}" data-about-image-alt="${escapeHtml(item.alt)}" aria-label="${escapeHtml(aboutLabels.view)}: ${escapeHtml(item.alt)}">
          ${item.imageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt)}">`}
          <span>${escapeHtml(aboutLabels.view)}</span>
        </button>
      </figure>`).join("");
      const gallery = index === aboutArticle.sections.length - 1
        ? `<div class="lux-about-carousel" data-about-carousel data-carousel-hint="${escapeHtml(aboutLabels.slide)}">
            <button type="button" class="lux-about-carousel-arrow is-prev" data-about-carousel-step="-1" aria-label="${escapeHtml(aboutLabels.previous)}"><svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg></button>
            <div class="lux-about-carousel-track">${figures}</div>
            <button type="button" class="lux-about-carousel-arrow is-next" data-about-carousel-step="1" aria-label="${escapeHtml(aboutLabels.next)}"><svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"></path></svg></button>
          </div>`
        : `<div class="lux-reader-section-media">${figures}</div>`;
      const divider = dividerMedia && index === dividerMedia.section
        ? `<figure class="lux-about-section-divider">${dividerMedia.imageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(dividerMedia.src)}" alt="${escapeHtml(dividerMedia.alt)}">`}</figure>`
        : "";
      const virtualTour = tour?.url && index === tour.section
        ? `<figure id="virtual-tour" class="lux-about-vr">
            <iframe loading="lazy" src="${escapeHtml(tour.url)}" title="${escapeHtml(tour.title)}" allow="fullscreen; accelerometer; gyroscope" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
            <figcaption><span>${escapeHtml(tour.caption)}</span><a href="${escapeHtml(tour.url)}" target="_blank" rel="noopener">${escapeHtml(tour.linkLabel)}<svg class="lux-lucide" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7"></path><path d="M7 7h10v10"></path></svg></a></figcaption>
          </figure>`
        : "";
      return `${divider}${virtualTour}<section class="lux-reader-section" id="lux-about-section-${index}">
        <h3>${headingHtml ?? escapeHtml(heading)}</h3>
        ${paragraphs(content)}
        ${gallery}
      </section>`;
    }).join("");

    aboutMount.innerHTML = `
      <div class="lux-recent-events-inner">
        <header class="lux-recent-events-head">
          <span>${escapeHtml(aboutLabels.kicker)}</span>
          <h2>${escapeHtml(aboutLabels.title)}</h2>
        </header>
      </div>
      <article class="lux-reader-layout">
        <section class="lux-reader-hero">
          <div class="lux-reader-hero-copy">
            <div class="lux-reader-meta-grid"><span>${escapeHtml(aboutLabels.journal)}</span><span>${escapeHtml(aboutLabels.title)}</span><span>${escapeHtml(aboutLabels.story)}</span><span>${escapeHtml(aboutLabels.madeIn)}</span></div>
            <h2>${titleRest.length ? `<span class="lux-about-title-brand">${escapeHtml(titleBrand)}｜</span>${escapeHtml(titleRest.join("｜"))}` : escapeHtml(titleBrand)}</h2>
            <p class="lux-reader-summary">${escapeHtml(aboutArticle.intro)}</p>
          </div>
          <figure class="lux-reader-cover">
            <button type="button" class="lux-about-image-button" data-about-image="${escapeHtml(aboutArticle.image)}" data-about-image-alt="${escapeHtml(aboutLabels.portrait)}" aria-label="${escapeHtml(aboutLabels.view)}: ${escapeHtml(aboutLabels.portrait)}">
              ${aboutArticle.imageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(aboutArticle.image)}" alt="${escapeHtml(aboutLabels.portrait)}">`}
              <span>${escapeHtml(aboutLabels.view)}</span>
            </button>
          </figure>
        </section>
        <section class="lux-reader-content lux-about-content">
          <div class="lux-reader-copy">
            <section class="lux-reader-section lux-reader-section-opening">${paragraphs(aboutArticle.opening)}</section>
            ${sectionHtml}
            ${aboutArticle.quote ? `<blockquote class="lux-reader-quote">${aboutArticle.quoteHtml ?? escapeHtml(aboutArticle.quote)}</blockquote>` : ""}
          </div>
        </section>
      </article>`;
    if (typeof initLuxScrollReveal === "function") initLuxScrollReveal(aboutMount);
  };
  renderAboutStory();

  if (aboutMount) {
    aboutMount.querySelectorAll("[data-about-carousel]").forEach((carousel) => {
      const track = carousel.querySelector(".lux-about-carousel-track");
      if (!track) return;
      let timer;
      const advance = () => track.scrollTo({ left: track.scrollLeft >= track.scrollWidth - track.clientWidth - 1 ? 0 : track.scrollLeft + track.clientWidth * .8, behavior: "smooth" });
      const stop = () => clearInterval(timer);
      const start = () => {
        stop();
        if (!matchMedia("(prefers-reduced-motion: reduce), (max-width: 767px)").matches && track.scrollWidth > track.clientWidth) timer = setInterval(advance, 4000);
      };
      carousel.addEventListener("mouseenter", stop);
      carousel.addEventListener("mouseleave", start);
      carousel.addEventListener("focusin", stop);
      carousel.addEventListener("focusout", (event) => { if (!carousel.contains(event.relatedTarget)) start(); });
      document.addEventListener("visibilitychange", () => document.hidden ? stop() : start());
      start();
    });
    const lightbox = document.createElement("dialog");
    lightbox.className = "lux-about-lightbox";
    lightbox.innerHTML = `<div class="lux-image-lightbox-frame"><button type="button" data-about-lightbox-close aria-label="${escapeHtml(aboutLabels.close)}"><svg class="lux-lucide" viewBox="0 0 24 24" aria-hidden="true"><path d="m18 6-12 12"/><path d="m6 6 12 12"/></svg></button><img loading="lazy" decoding="async" alt=""></div>`;
    document.body.appendChild(lightbox);

    document.addEventListener("click", (event) => {
      const imageTrigger = event.target.closest("[data-about-image]");
      if (imageTrigger) {
        const image = lightbox.querySelector("img");
        image.src = imageTrigger.dataset.aboutImage;
        image.alt = imageTrigger.dataset.aboutImageAlt || "";
        luxShowMediaDialog(lightbox);
        return;
      }

      const carouselTrigger = event.target.closest("[data-about-carousel-step]");
      if (carouselTrigger) {
        const track = carouselTrigger.closest("[data-about-carousel]").querySelector(".lux-about-carousel-track");
        track.scrollBy({ left: Number(carouselTrigger.dataset.aboutCarouselStep) * track.clientWidth * .8, behavior: "smooth" });
        return;
      }

      if (event.target === lightbox || event.target.closest("[data-about-lightbox-close]")) lightbox.close();
    });
  }

  const syncReaderCards = () => {
    const seen = new Set();
    const sync = (node, article) => {
      if (!node || seen.has(node) || node.closest(".lux-home-harvest, .lux-olive-recipe-stories") || node.matches(".lux-recipe-theme-card")) return;
      seen.add(node);
      if (node.matches(".lux-journal-season-card")) article = {...article, cardTitle: article.title, cardImage: article.image, cardPosition: article.cardPosition || "center"};
      const image = node.querySelector("img");
      const background = node.querySelector(".lux-dark-photo-bg, [style*='background-image']");
      if (image) {
        const source = article.cardImage || article.image;
        const existing = image.getAttribute("data-lux-src") || image.getAttribute("src");
        const sameImage = existing && new URL(window.luxImageSource(existing), document.baseURI).pathname === new URL(source, document.baseURI).pathname;
        if (!sameImage) {
          image.removeAttribute("srcset");
          image.removeAttribute("sizes");
          image.removeAttribute("data-lux-mobile-src");
          if (image.hasAttribute("data-lux-src")) image.setAttribute("data-lux-src", window.luxImageSource(source, true));
          else image.src = window.luxImageSource(source, true);
        }
        if (!sameImage) image.removeAttribute("data-lux-page-alt");
        if (image.getAttribute("data-lux-page-alt") !== "1" || !image.alt.trim()) {
          image.alt = article.cardImageAlt ?? article.imageAlt ?? article.cardTitle ?? article.title;
        }
        if (article.cardPosition || article.coverPosition) image.style.objectPosition = article.cardPosition || article.coverPosition;
      } else if (background) {
        background.style.backgroundImage = `url("${article.cardImage || article.image}")`;
      }
      // The About feature may have its own editorial title and linked product comparison.
      // Keep those links intact when syncing the associated article's cover.
      if (node.closest("#featured") && node.querySelector("p a[href]")) return;
      const heading = node.querySelector("h1,h2,h3,h4");
      const headingLabel = heading?.querySelector("a") || heading;
      if (headingLabel) headingLabel.textContent = article.cardTitle || article.title;
      const eyebrow = Array.from(node.querySelectorAll("span"))
        .find((span) => !span.closest("a,button") && !span.classList.contains("material-symbols-outlined") && /\D/.test(span.textContent.trim()) && span.textContent.trim().length < 64);
      if (eyebrow) eyebrow.textContent = article.cardEyebrow || article.eyebrow;
      const paragraph = node.querySelector("p");
      if (paragraph) {
        paragraph.textContent = article.cardText || article.intro;
        paragraph.style.whiteSpace = article.cardText?.includes("\n") ? "pre-line" : "";
      }
    };

    document.querySelectorAll("[data-reader-open]").forEach((trigger) => {
      if (trigger.closest(".lux-home-market-collage")) return;
      const id = trigger.dataset.readerOpen;
      const article = window.LUXUREAT_ACADEMY_DATA?.articles?.[id] || articles[id];
      if (!article) return;
      sync(trigger.closest(".lux-journal-season-card, .lux-reader-card, .article-card") || trigger.parentElement, article);
    });
  };
  syncReaderCards();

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
  let archiveOrigin = false;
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
  const caviarSpeciesSlugs = new Set(["white-sturgeon-caviar", "sevruga-caviar", "oscetra-caviar", "kaluga-amur-caviar", "beluga-caviar", "baerii-caviar"]);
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

  const topicArt = (article) => article.imageHtml || (article.image
    ? `<img loading="lazy" decoding="async" src="${escapeHtml(article.image)}" alt="${escapeHtml(article.imageAlt ?? article.title)}">`
    : `<div class="lux-reader-cover-art ${escapeHtml(article.artClass || "is-caviar")}" role="img" aria-label="${escapeHtml(article.title)}"></div>`);

  const relatedArt = (id, article) => {
    // An opened article carries its full-size hero. Reuse the public list
    // entry for the small recommendation even after navigating back.
    const card = window.LUXUREAT_ACADEMY_DATA?.articles?.[id];
    if (!card?.image) return topicArt(article);
    const sizes = card.imageSrcset ? `srcset="${escapeHtml(card.imageSrcset)}" sizes="auto, 310px"` : "";
    return `<img loading="lazy" decoding="async" ${sizes} src="${escapeHtml(card.image)}" alt="${escapeHtml(card.imageAlt ?? card.title)}">`;
  };

  const textHero = (metadata, title, summary, cover) => `<section class="lux-reader-hero">
    <div class="lux-reader-hero-copy">
      <div class="lux-reader-meta-grid">${metadata.filter(Boolean).map(item => `<span>${escapeHtml(item)}</span>`).join("")}</div>
      <h2 id="lux-reader-title">${formatTitle(title)}</h2>
      ${summary ? `<p class="lux-reader-summary">${escapeHtml(summary)}</p>` : ""}
    </div>
    ${cover ? `<figure class="lux-reader-cover">${cover}</figure>` : ""}
  </section>`;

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
    if (article.cmsHtml !== undefined && article.slug && article.type !== "recipe") {
      const cmsDoc = document.createElement("div");
      cmsDoc.innerHTML = article.cmsHtml;
      const cmsHeadings = [...cmsDoc.querySelectorAll("h2, h3")];
      cmsHeadings.forEach((heading, index) => { heading.id = `lux-reader-section-${index}`; });
      const plainText = `${article.intro} ${cmsDoc.textContent}`;
      const units = article.lang === "zh" ? plainText.replace(/\s/g, "").length / 300 : (plainText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length / 200;
      const readTime = article.lang === "zh" ? `${Math.max(1, Math.ceil(units))} 分钟阅读` : `${Math.max(1, Math.ceil(units))} min read`;
      const metaParts = (article.meta || "").split("·").map((part) => part.trim()).filter(Boolean);
      const date = article.date || article.publishedAt || (metaParts.find((part) => /^(?:19|20)\d{2}(?:[-./年]\d{1,2})?/.test(part)));
      const metadata = [shared.pages?.blog?.label, article.column || article.eyebrow, readTime, article.keyword || metaParts.find((part) => !/^(?:19|20)\d{2}/.test(part)) || article.topicLabel];
      const sidebar = [[article.lang === "zh" ? "栏目" : "Column", article.column || article.eyebrow], [article.lang === "zh" ? "档案" : "Series", article.archive || article.topicLabel], [article.lang === "zh" ? "日期" : "Date", date]];
      const tocLabel = article.lang === "zh" ? "目录" : "Contents";
      body.innerHTML = `<article class="lux-reader-layout lux-academy-reader${article.wideCover ? " is-wide-cover" : ""}">${textHero(metadata, article.title, article.intro, article.image ? topicArt(article) : "")}<section class="lux-reader-content"><aside class="lux-reader-aside">${sidebar.map(([label, value]) => `<span>${escapeHtml(label)}：${escapeHtml(value)}</span>`).join("")}</aside><aside class="lux-reader-pull"><p>${escapeHtml(article.asideSummary || article.intro)}</p><nav class="lux-reader-toc" aria-label="${escapeHtml(tocLabel)}"><span>${escapeHtml(tocLabel)}</span>${cmsHeadings.map((heading) => `<a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.textContent.trim())}</a>`).join("")}</nav></aside><div class="lux-reader-copy lux-cms-prose">${cmsDoc.innerHTML}</div></section>${article.related?.length ? `<section class="lux-reader-related"><div class="lux-reader-related-head"><h3>${escapeHtml(copy.related)}</h3></div><div class="lux-reader-related-grid">${article.related.map((relatedId) => { const related = articles[relatedId]; const isCaviarSpecies = caviarSpeciesSlugs.has(related?.slug); return related ? `<button type="button"${related.wideCover || isCaviarSpecies ? ` class="${[related.wideCover && "is-wide-cover", isCaviarSpecies && "is-caviar-species-related"].filter(Boolean).join(" ")}"` : ""} data-reader-related="${escapeHtml(relatedId)}"><span class="lux-reader-related-media">${relatedArt(relatedId, related)}<span class="lux-reader-related-cta">${copy.read}</span></span><span>${escapeHtml(article.topicLabel || related.topicLabel)}</span><strong>${escapeHtml(related.title)}</strong></button>` : ""; }).join("")}</div></section>` : ""}</article>`;
      window.luxPrioritizeReaderImages?.(body.firstElementChild, ".lux-reader-copy img");
      showReader(copy);
      return;
    }
    if (article.type === "recipe" && article.recipe) {
      let recipe = article.recipe;
      const slots = article.bodySlots;
      let cmsFacts, cmsNutrition;
      if (slots) recipe = {...recipe, time: slots.time, difficulty: slots.difficulty, servings: slots.servings, ingredients: slots.ingredients, steps: slots.steps, nutrition: slots.nutrition};
      if (!window.LUXUREAT_WP_CONTENT && article.cmsHtml) {
        const cms = document.createElement("div");
        cms.innerHTML = article.cmsHtml;
        const items = (selector) => [...(cms.querySelector(selector)?.querySelectorAll("li") || [])].map((node) => node.textContent.trim());
        cmsFacts = [...cms.querySelectorAll(":scope > p")].map(luxRecipeFacts).find(Boolean);
        cmsNutrition = [...cms.querySelectorAll("dl dt")].filter(dt => dt.nextElementSibling?.matches("dd"))
          .map(dt => [dt.innerHTML, dt.nextElementSibling.innerHTML]);
        const ingredients = items("ul");
        const steps = items("ol");
        recipe = { ...recipe, ingredients: ingredients.length ? ingredients : recipe.ingredients, steps: steps.length ? steps : recipe.steps };
      }
      const relatedKnowledge = article.relatedKnowledge || [];
      const recipeLabels = article.lang === "zh"
        ? { time: "时间", difficulty: "难度", servings: "份量", ingredients: "食材", method: "准备", nutrition: "每份的估计营养成分", region: "参考产区", oil: "推荐用油", professionalTip: "专业提示", foodSafety: "食品安全", allergens: "过敏原提示", substitutions: "可替换食材", knowledge: "相关知识", products: "相关产品" }
        : { time: "Time", difficulty: "Difficulty", servings: "Serves", ingredients: "Ingredients", method: "Method", nutrition: "Estimated nutrition per serving", region: "Reference region", oil: "Suggested oil", professionalTip: "Professional tip", foodSafety: "Food safety", allergens: "Allergen note", substitutions: "Substitutions", knowledge: "Related guide", products: "Related products" };
      const productCategories = article.productCategories?.length
        ? article.productCategories
        : [article.productCategory].filter(Boolean);
      const productIndex = pageHref("product");
      const productUrl = productIndex && new URL(productIndex);
      if (productUrl && productCategories.length) productUrl.searchParams.set("category", productCategories.join(","));
      const productHref = productUrl?.href;
      const productCta = recipe.products;
      // Values in WP nutrition slots are already rendered HTML, including inline links.
      const recipeTable = (title, rows) => rows.length
        ? `<table class="lux-recipe-data" aria-label="${escapeHtml(title)}"><tbody>${rows.map(([label, value]) => `<tr><th scope="row">${label}</th><td>${value}</td></tr>`).join("")}</tbody></table>`
        : "";
      const factsRows = (cmsFacts || [[recipeLabels.time, recipe.time], [recipeLabels.difficulty, recipe.difficulty], [recipeLabels.servings, recipe.servings]])
        .filter(([, value]) => value).map(([label, value]) => [label, escapeHtml(value)]);
      const nutritionRows = cmsNutrition?.length ? cmsNutrition : slots ? recipe.nutrition
        : recipe.nutrition.map(([label, value]) => [escapeHtml(label), escapeHtml(value)]);
      const detailRows = [[recipeLabels.region, recipe.region], [recipeLabels.oil, recipe.oil], [recipeLabels.professionalTip, recipe.professionalTip], [recipeLabels.foodSafety, recipe.foodSafety], [recipeLabels.allergens, recipe.allergens], [recipeLabels.substitutions, recipe.substitutions]]
        .filter(([, value]) => value).map(([label, value]) => [label, escapeHtml(value)]);
      if (relatedKnowledge.length) detailRows.push([recipeLabels.knowledge, `<nav class="flex flex-col items-start gap-2" aria-label="${recipeLabels.knowledge}">${relatedKnowledge.map((link) => `<a class="lux-recipe-product-link" href="${escapeHtml(link.href)}">${escapeHtml(link.label)}<svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`).join("")}</nav>`]);
      if (productCta && productHref) detailRows.push([recipeLabels.products, `<a class="lux-recipe-product-link" href="${escapeHtml(productHref)}" data-lux-cta data-lux-cta-type="product" data-lux-cta-id="${escapeHtml(id)}" data-lux-cta-location="recipe-details">${escapeHtml(productCta)}<svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`]);
      body.innerHTML = `
        <article class="lux-reader-layout lux-recipe-reader">
          ${textHero([article.eyebrow, recipe.region], article.title, article.intro, topicArt(article))}
          ${recipeTable(localized("食谱信息", "Recipe facts"), factsRows)}
          <section class="lux-recipe-body">
            <aside class="lux-recipe-ingredients">
              <h3>${recipeLabels.ingredients}</h3>
              <ul>${recipe.ingredients.map((item) => `<li>${slots ? item : escapeHtml(item)}</li>`).join("")}</ul>
              ${slots?.ingredientsMediaHtml || ""}
            </aside>
            <div class="lux-recipe-method">
              <h3>${recipeLabels.method}</h3>
              <ol>${recipe.steps.map((item) => `<li>${slots ? item : escapeHtml(item)}</li>`).join("")}</ol>
              ${slots?.stepsMediaHtml || ""}
            </div>
          </section>
          <section class="lux-recipe-nutrition">
            <header><h3>${recipeLabels.nutrition}</h3></header>
            ${recipe.nutritionNote ? `<p class="lux-recipe-nutrition-note">${escapeHtml(recipe.nutritionNote)}</p>` : ""}
            ${recipeTable(recipeLabels.nutrition, nutritionRows)}
            ${article.video ? `<figure class="lux-recipe-video">
              <video controls playsinline preload="none" poster="${escapeHtml(article.video.poster || article.image)}" aria-label="${escapeHtml([article.title, editorial("journal-stock-footage")].filter(Boolean).join(" — "))}"><source src="${escapeHtml(article.video.src)}" type="${escapeHtml(article.video.mime || "video/mp4")}"></video>
              <figcaption>${escapeHtml(article.video.description)}</figcaption>
            </figure>` : ""}
            ${article.extraVideos?.length ? `<div class="lux-recipe-extra-videos">${article.extraVideos.map((src, index) => `<video style="flex-grow: ${article.extraVideoRatios[index]}; aspect-ratio: ${article.extraVideoRatios[index]}" data-lux-autoplay muted loop playsinline preload="none" controls aria-label="${escapeHtml(article.title)} ${index + 1}"><source data-src="${escapeHtml(src)}" type="${escapeHtml(article.extraVideoMimes?.[index] || "video/mp4")}"></video>`).join("")}</div>` : ""}
          </section>
          ${recipeTable(localized("食谱明细", "Recipe details"), detailRows)}
          ${slots?.extraHtml ? `<div class="lux-cms-prose">${slots.extraHtml}</div>` : ""}
        </article>`;
      showReader(copy);
      return;
    }
    const articleSections = article.sections || [];
    const contentText = (item) => typeof item === "string"
      ? item
      : item?.type === "table"
        ? item.rows.flat().join(" ")
        : item?.lines?.join("") || item?.text || "";
    const paragraphs = (content, mergeShortCopy = false) => {
      const items = Array.isArray(content) ? content : [content];
      if (mergeShortCopy && items.every((item) => typeof item === "string")) {
        const groups = [];
        for (const item of items) {
          const isListItem = item.startsWith("• ");
          const previous = groups.at(-1);
          if (isListItem && previous?.type === "list") previous.items.push(item.slice(2));
          else if (isListItem) groups.push({ type: "list", items: [item.slice(2)] });
          else if (previous?.type === "copy") previous.items.push(item);
          else groups.push({ type: "copy", items: [item] });
        }
        return groups.map((group) => group.type === "list"
          ? `<ul class="lux-reader-prose-list">${group.items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`
          : `<p>${group.items.map(escapeHtml).join(article.lang === "zh" ? "" : " ")}</p>`).join("");
      }
      return items.map((item) => item?.type === "html" ? item.html : item?.type === "table"
        ? `<div class="lux-reader-table-wrap"><table><tbody>${item.rows.map((row, rowIndex) => `<tr>${row.map((cell) => `<${rowIndex ? "td" : "th"}>${escapeHtml(cell)}</${rowIndex ? "td" : "th"}>`).join("")}</tr>`).join("")}</tbody></table></div>`
        : item?.type === "strong"
        ? `<p class="lux-reader-inline-heading"><strong>${escapeHtml(item.text)}</strong></p>`
        : item?.type === "quote"
          ? `<blockquote class="lux-reader-indent-quote">${item.lines.map((line, index) => `<p>${item.bold?.includes(index) ? `<strong>${escapeHtml(line)}</strong>` : escapeHtml(line)}</p>`).join("")}</blockquote>`
          : `<p>${escapeHtml(item)}</p>`)
        .join("");
    };
    const opening = article.opening || [];
    const plainText = [article.intro, ...opening.map(contentText), ...articleSections.flatMap(([, content]) => (Array.isArray(content) ? content : [content]).map(contentText))].join(" ");
    const units = article.lang === "zh" ? plainText.replace(/\s/g, "").length / 300 : (plainText.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length / 200;
    const minutes = Math.max(1, Math.ceil(units));
    const metaParts = (article.meta || "").split("·").map((part) => part.trim()).filter(Boolean);
    const readTime = article.lang === "zh" ? `${minutes} 分钟阅读` : `${minutes} min read`;
    const issue = article.column || article.archiveGroup || article.topicLabel;
    const metaItems = [issue, article.eyebrow, readTime, metaParts[1] || metaParts[0] || ""];
    const asideRows = [
      [article.lang === "zh" ? "栏目" : "Column", article.column || article.eyebrow],
      [article.lang === "zh" ? "档案" : "Series", article.archive ?? localizeArchiveLabel(metaParts[0]) ?? copy.archive],
      [article.lang === "zh" ? "日期" : "Date", article.date || article.publishedAt || (metaParts.find((part) => /^(?:19|20)\d{2}(?:[-./年]\d{1,2})?/.test(part)))],
    ].filter(([, value]) => value);
    const tocLabel = article.lang === "zh" ? "目录" : "Contents";
    const figureLabel = article.lang === "zh" ? "图" : "Figure";
    const openingHtml = opening.length ? `<section class="lux-reader-section lux-reader-section-opening">${paragraphs(opening, Boolean(article.slug))}</section>` : "";
    const articleLinks = [article.cta].filter(item => item?.label && typeof item.href === "string" && /^(?:https?:|\/(?![\/\\])|[a-z-]+\.html)/i.test(item.href)).map(safeLink).filter(Boolean);
    const primaryArticleLink = articleLinks[0];
    const secondaryArticleLinks = articleLinks.slice(1);
    const middleSectionIndex = Math.max(0, Math.ceil(articleSections.length / 2) - 1);
    const linkType = (href) => href.includes("recipe=") ? "recipe" : /(?:product|new)\.html/.test(href) ? "product" : "content";
    const sectionHtml = articleSections.map(([heading, content, headingHtml], index) => {
      const media = article.sectionMedia?.[index] || [];
      return `
          <section class="lux-reader-section" id="lux-reader-section-${index}">
            <h3>${headingHtml ?? escapeHtml(heading)}</h3>
            ${paragraphs(content, Boolean(article.slug))}
            ${media.length ? `<div class="lux-reader-section-media">${media.map((item, mediaIndex) => `
              <figure>
                <button type="button" class="lux-reader-image-button" data-reader-image="${escapeHtml(item.src)}" aria-label="${escapeHtml(article.lang === "zh" ? `放大查看：${item.alt || heading}` : `View full size: ${item.alt || heading}`)}">
                  ${item.imageHtml || `<img loading="lazy" decoding="async" src="${escapeHtml(item.src)}" alt="${escapeHtml(item.alt ?? heading)}">`}
                </button>
                <figcaption>${figureLabel} ${String(mediaIndex + 1).padStart(2, "0")} / ${escapeHtml(heading)}</figcaption>
              </figure>`).join("")}</div>` : ""}
          </section>
          ${primaryArticleLink && index === middleSectionIndex ? `<nav class="lux-reader-article-links lux-reader-inline-links" aria-label="${escapeHtml(copy.related)}"><a class="lux-recipe-product-link" href="${escapeHtml(primaryArticleLink.href)}" data-lux-cta data-lux-cta-type="${linkType(primaryArticleLink.href)}" data-lux-cta-id="${escapeHtml(article.slug || id)}" data-lux-cta-location="article-body">${escapeHtml(primaryArticleLink.label.replace(/\s*→\s*$/, ""))}<svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a></nav>` : ""}`;
    }).join("");
    const tocHtml = articleSections.map(([heading], index) => `<a href="#lux-reader-section-${index}">${escapeHtml(article.tocLabels?.[index] || heading)}</a>`).join("");

    body.innerHTML = `
      <article data-reader-id="${escapeHtml(id)}" class="lux-reader-layout${article.slug ? " lux-academy-reader" : ""}${seasonalReaderIds.has(id) ? " lux-seasonal-reader" : ""}${article.wideCover ? " is-wide-cover" : ""}">
        <div class="lux-reader-rule"></div>
        <section class="lux-reader-hero">
          <div class="lux-reader-hero-copy">
            <div class="lux-reader-meta-grid">
              ${metaItems.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}
            </div>
            <h2 id="lux-reader-title">${escapeHtml(article.title)}</h2>
            <p class="lux-reader-summary">${escapeHtml(article.intro)}</p>
          </div>
          <figure class="lux-reader-cover">
            ${article.imageHtml || (article.image ? `<img loading="lazy" decoding="async" src="${escapeHtml(article.image)}" alt="${escapeHtml(article.imageAlt ?? article.title)}"${article.coverPosition ? ` style="object-position: ${escapeHtml(article.coverPosition)}"` : ""}>` : topicArt(article))}
            <figcaption>${figureLabel} 01 / ${escapeHtml(article.archive || article.eyebrow)}</figcaption>
          </figure>
        </section>
        <section class="lux-reader-content">
          <aside class="lux-reader-aside">
            ${asideRows.map(([label, value]) => `<span>${escapeHtml(label)}：${escapeHtml(value)}</span>`).join("")}
          </aside>
          <aside class="lux-reader-pull">
            <p>${escapeHtml(article.asideSummary || (article.type === "story" ? article.intro : article.quote))}</p>
            <nav class="lux-reader-toc" aria-label="${escapeHtml(tocLabel)}">
              <span>${escapeHtml(tocLabel)}</span>
              ${tocHtml}
            </nav>
          </aside>
          <div class="lux-reader-copy">
            ${openingHtml}
            ${sectionHtml}
            ${secondaryArticleLinks.length ? `<nav class="lux-reader-article-links" aria-label="${escapeHtml(copy.related)}">${secondaryArticleLinks.map((link) => `<a class="lux-recipe-product-link" href="${escapeHtml(link.href)}" data-lux-cta data-lux-cta-type="${linkType(link.href)}" data-lux-cta-id="${escapeHtml(article.slug || id)}" data-lux-cta-location="article-related">${escapeHtml(link.label.replace(/\s*→\s*$/, ""))}<svg class="lux-lucide" aria-hidden="true" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>`).join("")}</nav>` : ""}
            ${article.quote ? `<blockquote class="lux-reader-quote">${article.quoteHtml ?? escapeHtml(article.quote)}</blockquote>` : ""}
          </div>
        </section>
          <section class="lux-reader-related">
            <div class="lux-reader-related-head">
              <h3>${escapeHtml(copy.related)}</h3>
            </div>
            <div class="lux-reader-related-grid">
              ${article.related.map((relatedId) => {
                const item = articles[relatedId];
                return item ? `
                  <button type="button"${item.wideCover || caviarSpeciesSlugs.has(item.slug) ? ` class="${[item.wideCover && "is-wide-cover", caviarSpeciesSlugs.has(item.slug) && "is-caviar-species-related"].filter(Boolean).join(" ")}"` : ""} data-reader-related="${escapeHtml(relatedId)}">
                    <span class="lux-reader-related-media">
                      ${item.imageHtml || (item.image ? `<img loading="lazy" decoding="async" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.imageAlt ?? item.title)}">` : topicArt(item, true))}
                      <span class="lux-reader-related-cta">${copy.read}</span>
                    </span>
                    <span>${escapeHtml(item.archive || item.eyebrow || item.topicLabel)}</span>
                    <strong>${escapeHtml(item.title)}</strong>
                  </button>` : "";
              }).join("")}
            </div>
          </section>
      </article>`;

    showReader(copy);
  };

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
    if (request !== readerRequest) return;
    const article = event?.[lang];
    if (!event || !article) return;
    archiveOrigin = false;
    const copy = labels();
    const status = window.LUXUREAT_EVENT_UTILS?.getEventStatus(event);
    const eventLabel = status ? editorial("event-" + status) : article.category;
    const relatedNews = brandNews.filter(story => story.eventId === id && story[lang]?.title && newsHref(story.id));
    const allEvents = events.map(item => ({ item, copy: item[lang] })).filter(({ item, copy }) => copy && eventHref(item.id));
    const videoHtml = event.video ? `<figure class="lux-brand-news-media is-video"><video controls playsinline webkit-playsinline preload="metadata" width="${event.videoWidth || 720}" height="${event.videoHeight || 768}" poster="${escapeHtml(event.videoPoster || event.previewImage || event.image)}"><source src="${escapeHtml(event.video)}" type="video/mp4"></video><figcaption>${escapeHtml(event.videoSource?.[lang] || "")}</figcaption></figure>` : "";
    const media = galleryItems.find(item => item.eventId === id);
    const galleryHref = media && editorial("event-gallery-cta") && detailHref("gallery", "event-" + encodeURIComponent(id));
    const heading = escapeHtml(editorial("event-related-news"));
    const preview = (src, alt) => src ? `<img loading="lazy" decoding="async" src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">` : "";
    body.innerHTML = `
      <article class="lux-event-reader">
        <header class="lux-event-reader-intro">
          <div>
            <p>${escapeHtml(article.eyebrow)} / ${escapeHtml(article.category)}</p>
            <h2 id="lux-reader-title">${formatTitle(article.articleTitle)}</h2>
            ${article.subtitle ? `<p class="lux-event-reader-subtitle">${escapeHtml(article.subtitle)}</p>` : ""}
          </div>
          <p>${escapeHtml(article.intro)}</p>
        </header>
        <div class="lux-event-reader-layout">
          <section class="lux-event-reader-article">
            ${event.previewImage || event.image ? `<figure><img loading="lazy" decoding="async" src="${escapeHtml(event.previewImage || event.image)}" alt="${escapeHtml(event.imageAlt ?? article.articleTitle)}"></figure>` : ""}
            <div class="lux-event-reader-copy">
              <aside class="lux-event-reader-meta" aria-label="${escapeHtml(editorial("event-information"))}">
                <span>${escapeHtml(article.dateIso)}<br>${escapeHtml(article.city)}<br>${escapeHtml(article.category)}</span>
                <span>${escapeHtml(eventLabel)}<br>${escapeHtml(article.location)}</span>
              </aside>
              <div>
                ${event.cmsHtml !== undefined ? event.cmsHtml : `${article.sections.map(([heading, text]) => `<section><h3>${escapeHtml(heading)}</h3>${(Array.isArray(text) ? text : [text]).map((paragraph) => `<p>${formatEmphasis(paragraph)}</p>`).join("")}</section>`).join("")}
                ${videoHtml}
                <blockquote>${escapeHtml(article.quote)}</blockquote>`}
                ${relatedNews.length || galleryHref ? `<nav class="lux-brand-news-links" aria-label="${heading}">
                  <strong>${heading}</strong>
                  ${relatedNews.map(story => `<a href="${escapeHtml(newsHref(story.id))}" data-news-open="${escapeHtml(story.id)}">
                    ${preview(story.cardImage, story.imageAlt ?? story[lang].title)}
                    <span><small>${escapeHtml(editorial("event-news-centre"))}</small><strong>${escapeHtml(story[lang].title)}</strong></span><span aria-hidden="true">→</span>
                  </a>`).join("")}
                  ${galleryHref ? `<a href="${escapeHtml(galleryHref)}">
                    ${preview(media.poster || media.src, media.imageAlt ?? media[lang]?.title ?? article.articleTitle)}
                    <span><small>${escapeHtml(editorial("event-gallery"))}</small><strong>${escapeHtml(editorial("event-gallery-cta"))}</strong></span><span aria-hidden="true">→</span>
                  </a>` : ""}
                </nav>` : ""}
              </div>
            </div>
          </section>
          <aside class="lux-event-reader-index">
            <div><h3>${escapeHtml(editorial("event-index"))}</h3></div>
            ${allEvents.map(({ item, copy: itemCopy }) => `<a href="${escapeHtml(eventHref(item.id))}" data-event-open="${escapeHtml(item.id)}">${preview(item.poster || item.image, item.imageAlt ?? itemCopy.articleTitle)}<span><strong>${formatTitle(itemCopy.articleTitle)}</strong><small>${escapeHtml(itemCopy.city)} / ${escapeHtml(itemCopy.dateIso)}</small></span></a>`).join("")}
          </aside>
        </div>
      </article>`;
    history.replaceState(history.state, "", `#event-${encodeURIComponent(id)}`);
    showReader(copy);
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
    archiveOrigin = false;
    const copy = labels();
    const cmsHtml = window.LUXUREAT_CMS?.news?.[`${id}:${lang}`]?.cmsHtml;
    const linkedEvent = events.find((event) => event.id === item.eventId);
    const alternatives = new Map(brandNews
      .filter(story => story.id && story.id !== id && story[lang]?.title && newsHref(story.id))
      .map(story => [story.id, story]));
    const suggested = luxDrawThree("lux-news-draw:" + id, [...alternatives.keys()], lang,
      preserveStack || returnPosition?.id === "news:" + id).map(key => alternatives.get(key));
    const heading = escapeHtml(editorial("recommended-reading"));
    const renderMedia = (entry) => {
      if (entry.type === "video") return `<figure class="lux-brand-news-media is-video"><video controls playsinline webkit-playsinline preload="metadata" width="${item.videoWidth || 1080}" height="${item.videoHeight || 1920}" poster="${escapeHtml(item.videoPoster || item.cardImage)}"><source src="${escapeHtml(item.video)}" type="video/mp4"></video><figcaption>${lang === "zh" ? "视频来源：" : "Video source: "}${item.videoSourceUrl ? `<a href="${escapeHtml(item.videoSourceUrl)}" target="_blank" rel="noopener">arsial.lazio</a>` : "arsial.lazio"}</figcaption></figure>`;
      const alt = entry.alt?.[lang] ?? article.title;
      const imageCredit = entry.sourceUrl
        ? `<figcaption>${lang === "zh" ? "图片来源：" : "Image source: "}<a href="${escapeHtml(entry.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(entry.sourceName?.[lang] || entry.sourceUrl)}</a></figcaption>`
        : entry.note?.[lang] ? `<figcaption>${escapeHtml(entry.note[lang])}</figcaption>` : "";
      return `<figure class="lux-brand-news-media"><button type="button" data-reader-image="${escapeHtml(entry.src)}" aria-label="${escapeHtml(lang === "zh" ? `放大查看：${alt}` : `View full size: ${alt}`)}"><img loading="lazy" decoding="async" src="${escapeHtml(entry.src)}" alt="${escapeHtml(alt)}"></button>${imageCredit}</figure>`;
    };
    const renderParagraph = (paragraph) => paragraph?.type === "table"
      ? `<div class="lux-reader-table-wrap"><table><tbody>${paragraph.rows.map((row, index) => `<tr>${row.map((cell) => `<${index ? "td" : "th"}>${escapeHtml(cell)}</${index ? "td" : "th"}>`).join("")}</tr>`).join("")}</tbody></table></div>`
      : `<p>${escapeHtml(paragraph)}</p>`;
    const cover = item.imageHtml || (item.cardImage ? `<img loading="eager" decoding="async" src="${escapeHtml(item.cardImage)}" alt="${escapeHtml(article.imageAlt ?? article.title)}">` : "");
    body.innerHTML = `
      <article class="lux-brand-news-reader">
        ${cover ? `<figure class="lux-brand-news-hero">${cover}</figure>` : ""}
        <div class="lux-brand-news-sheet">
          <header>
            <p class="lux-brand-news-meta">${[article.date, article.category, article.author].filter(Boolean).map(item => `<span>${escapeHtml(item)}</span>`).join("")}</p>
            <h2 id="lux-reader-title">${escapeHtml(article.title)}</h2>
            ${article.intro ? `<p class="lux-brand-news-intro">${escapeHtml(article.intro)}</p>` : ""}
            ${article.sourceUrl ? `<a class="lux-brand-news-source" href="${escapeHtml(article.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(article.source)}<svg class="lux-lucide notranslate" translate="no" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a>` : ""}
          </header>
          <div class="lux-brand-news-copy">
            ${cmsHtml !== undefined ? cmsHtml : `
            ${article.opening.map(renderParagraph).join("")}

            ${(item.relatedLinks || []).filter((link) => !link[`${lang}Href`].includes("?category=caviar")).map((link) => `<p><a class="lux-brand-news-source" href="${escapeHtml(link[`${lang}Href`])}">${escapeHtml(link[lang])}<svg class="lux-lucide notranslate" translate="no" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a></p>`).join("")}
            ${(item.documents || []).map((file) => `<p><a class="lux-brand-news-source" href="${escapeHtml(luxJournalAsset(file.path))}" target="_blank" rel="noopener">${escapeHtml(file[lang])}</a></p>`).join("")}
            ${article.sections.map(([heading, paragraphs, sectionMedia = []]) => `<section>
              <h3>${escapeHtml(heading)}</h3>
              ${paragraphs.map(renderParagraph).join("")}
              ${sectionMedia.map(renderMedia).join("")}
            </section>`).join("")}
            ${(item.relatedLinks || []).filter((link) => link[`${lang}Href`].includes("?category=caviar")).map((link) => `<p><a class="lux-brand-news-source" href="${escapeHtml(link[`${lang}Href`])}">${escapeHtml(link[lang])}<svg class="lux-lucide notranslate" translate="no" aria-hidden="true" focusable="false" viewBox="0 0 24 24"><path d="M7 17 17 7M7 7h10v10"/></svg></a></p>`).join("")}
            `}
            ${linkedEvent && eventHref(linkedEvent.id) ? `<a href="${escapeHtml(eventHref(linkedEvent.id))}" class="lux-brand-news-event-link" data-event-open="${escapeHtml(linkedEvent.id)}"><img loading="lazy" decoding="async" src="${escapeHtml(linkedEvent.thumbnail || linkedEvent.poster || linkedEvent.image)}" alt="${escapeHtml(linkedEvent.imageAlt ?? linkedEvent[lang].articleTitle)}"><span><small>Exhibitions &amp; Events</small><strong>${formatTitle(linkedEvent[lang].articleTitle)}</strong></span><span aria-hidden="true">→</span></a>` : ""}
            ${suggested.length ? `<nav class="lux-brand-news-links" aria-label="${heading}">
              <strong>${heading}</strong>
              ${suggested.map(story => `<a href="${escapeHtml(newsHref(story.id))}" data-news-open="${escapeHtml(story.id)}">
                ${story.cardImage ? `<img loading="lazy" decoding="async" src="${escapeHtml(story.cardImage)}" alt="">` : "<span></span>"}
                <span><small>${escapeHtml(story[lang].category || "")}</small><strong>${escapeHtml(story[lang].title)}</strong></span>
                <span aria-hidden="true">→</span>
              </a>`).join("")}
            </nav>` : ""}
          </div>
        </div>
      </article>`;
    if (cmsHtml !== undefined) body.querySelectorAll(".lux-brand-news-copy img").forEach((image) => {
      if (image.closest("a, button")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.readerImage = window.LUXUREAT_CMS?.news?.[`${id}:${lang}`]?.imageOriginals?.[image.getAttribute("src")] || image.src;
      button.setAttribute("aria-label", lang === "zh" ? `放大查看：${image.alt}` : `View full size: ${image.alt}`);
      image.replaceWith(button);
      button.append(image);
    });
    setReaderHash(`#news-${encodeURIComponent(id)}`, id);
    showReader(copy);
  };

  const open = (id, nested = false) => {
    if (nested && currentId) return render(id, true);
    stack.length = 0;
    archiveOrigin = false;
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
    archiveOrigin = false;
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
      archiveOrigin = false;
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
      archiveOrigin = true;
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
