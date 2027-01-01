function createLuxBrandViews({
  body, events, brandNews, galleryItems, lang, escapeHtml, formatTitle,
  formatEmphasis, editorial, detailHref, eventHref, newsHref,
}) {
  const eventView = (event, id) => {
    const article = event[lang];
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
  };

  const newsView = (item, id, returning) => {
    const article = item[lang];
    const cmsHtml = window.LUXUREAT_CMS?.news?.[`${id}:${lang}`]?.cmsHtml;
    const linkedEvent = events.find((event) => event.id === item.eventId);
    const alternatives = new Map(brandNews
      .filter(story => story.id && story.id !== id && story[lang]?.title && newsHref(story.id))
      .map(story => [story.id, story]));
    const suggested = luxDrawThree("lux-news-draw:" + id, [...alternatives.keys()], lang,
      returning).map(key => alternatives.get(key));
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
  };
  return {eventView, newsView};
}
