function createLuxArticleRenderer({
  articles, body, shared, editorial, localized, escapeHtml, formatTitle, pageHref,
  safeLink, localizeArchiveLabel, showReader, seasonalReaderIds,
}) {
  const caviarSpeciesSlugs = new Set(["white-sturgeon-caviar", "sevruga-caviar", "oscetra-caviar", "kaluga-amur-caviar", "beluga-caviar", "baerii-caviar"]);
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

  const relatedCards = (article, copy, blog = false) => {
    if (blog && !article.related?.length) return "";
    const cards = (article.related || []).map(id => {
      const item = articles[id];
      if (!item) return "";
      const classes = [item.wideCover && "is-wide-cover", caviarSpeciesSlugs.has(item.slug) && "is-caviar-species-related"].filter(Boolean);
      const label = blog ? article.topicLabel || item.topicLabel : item.archive || item.eyebrow || item.topicLabel;
      return `<button type="button"${classes.length ? ` class="${classes.join(" ")}"` : ""} data-reader-related="${escapeHtml(id)}">
        <span class="lux-reader-related-media">
          ${blog ? relatedArt(id, item) : topicArt(item)}
          <span class="lux-reader-related-cta">${copy.read}</span>
        </span>
        <span>${escapeHtml(label)}</span>
        <strong>${escapeHtml(item.title)}</strong>
      </button>`;
    }).join("");
    return `<section class="lux-reader-related">
      <div class="lux-reader-related-head"><h3>${escapeHtml(copy.related)}</h3></div>
      <div class="lux-reader-related-grid">${cards}</div>
    </section>`;
  };

  const readingTime = (text, lang) => {
    const units = lang === "zh" ? text.replace(/\s/g, "").length / 300 : (text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g) || []).length / 200;
    const minutes = Math.max(1, Math.ceil(units));
    return lang === "zh" ? `${minutes} 分钟阅读` : `${minutes} min read`;
  };
  return (article, id, copy) => {
    if (article.cmsHtml !== undefined && article.slug && article.type !== "recipe") {
      const cmsDoc = document.createElement("div");
      cmsDoc.innerHTML = article.cmsHtml;
      const cmsHeadings = [...cmsDoc.querySelectorAll("h2, h3")];
      cmsHeadings.forEach((heading, index) => { heading.id = `lux-reader-section-${index}`; });
      const plainText = `${article.intro} ${cmsDoc.textContent}`;
      const readTime = readingTime(plainText, article.lang);
      const metaParts = (article.meta || "").split("·").map((part) => part.trim()).filter(Boolean);
      const date = article.date || article.publishedAt || (metaParts.find((part) => /^(?:19|20)\d{2}(?:[-./年]\d{1,2})?/.test(part)));
      const metadata = [shared.pages?.blog?.label, article.column || article.eyebrow, readTime, article.keyword || metaParts.find((part) => !/^(?:19|20)\d{2}/.test(part)) || article.topicLabel];
      const sidebar = [[article.lang === "zh" ? "栏目" : "Column", article.column || article.eyebrow], [article.lang === "zh" ? "档案" : "Series", article.archive || article.topicLabel], [article.lang === "zh" ? "日期" : "Date", date]];
      const tocLabel = article.lang === "zh" ? "目录" : "Contents";
      body.innerHTML = `<article class="lux-reader-layout lux-academy-reader${article.wideCover ? " is-wide-cover" : ""}">${textHero(metadata, article.title, article.intro, article.image ? topicArt(article) : "")}<section class="lux-reader-content"><aside class="lux-reader-aside">${sidebar.map(([label, value]) => `<span>${escapeHtml(label)}：${escapeHtml(value)}</span>`).join("")}</aside><aside class="lux-reader-pull"><p>${escapeHtml(article.asideSummary || article.intro)}</p><nav class="lux-reader-toc" aria-label="${escapeHtml(tocLabel)}"><span>${escapeHtml(tocLabel)}</span>${cmsHeadings.map((heading) => `<a href="#${escapeHtml(heading.id)}">${escapeHtml(heading.textContent.trim())}</a>`).join("")}</nav></aside><div class="lux-reader-copy lux-cms-prose">${cmsDoc.innerHTML}</div></section>${relatedCards(article, copy, true)}</article>`;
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
    const readTime = readingTime(plainText, article.lang);
    const metaParts = (article.meta || "").split("·").map((part) => part.trim()).filter(Boolean);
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
    const link = article.cta;
    const primaryArticleLink = link?.label && typeof link.href === "string" && /^(?:https?:|\/(?![\/\\])|[a-z-]+\.html)/i.test(link.href) && safeLink(link);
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
            ${article.quote ? `<blockquote class="lux-reader-quote">${article.quoteHtml ?? escapeHtml(article.quote)}</blockquote>` : ""}
          </div>
        </section>
        ${relatedCards(article, copy)}
      </article>`;

    showReader(copy);
  };
}
