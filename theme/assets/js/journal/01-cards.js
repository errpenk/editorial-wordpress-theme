const luxJournalAssetBase = new URL("../", document.currentScript?.src || location.href);
const luxJournalAsset = (path) => new URL(path, luxJournalAssetBase).href;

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


function syncLuxReaderCards(articles) {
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
      const sameImage = existing && new URL(existing, document.baseURI).pathname === new URL(source, document.baseURI).pathname;
      if (!sameImage) {
        image.removeAttribute("srcset");
        image.removeAttribute("sizes");
        image.removeAttribute("data-lux-mobile-src");
        if (image.hasAttribute("data-lux-src")) image.setAttribute("data-lux-src", source);
        else image.src = source;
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
}
