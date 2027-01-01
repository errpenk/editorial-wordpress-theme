function createLuxBrandViews({
  body, events, brandNews, galleryItems, lang, escapeHtml, formatTitle,
  editorial, detailHref, eventHref, newsHref,
}) {
  const eventView = (event, id) => {
    const article = event[lang];
    const status = window.LUXUREAT_EVENT_UTILS?.getEventStatus(event);
    const eventLabel = status ? editorial("event-" + status) : article.category;
    const relatedNews = brandNews.filter(story => story.eventId === id && story[lang]?.title && newsHref(story.id));
    const allEvents = events.map(item => ({ item, copy: item[lang] })).filter(({ item, copy }) => copy && eventHref(item.id));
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
                ${event.cmsHtml ?? ""}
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
    const record = window.LUXUREAT_CMS?.news?.[`${id}:${lang}`];
    const linkedEvent = events.find((event) => event.id === item.eventId);
    const alternatives = new Map(brandNews
      .filter(story => story.id && story.id !== id && story[lang]?.title && newsHref(story.id))
      .map(story => [story.id, story]));
    const suggested = luxDrawThree("lux-news-draw:" + id, [...alternatives.keys()], lang,
      returning).map(key => alternatives.get(key));
    const heading = escapeHtml(editorial("recommended-reading"));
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
            ${record?.cmsHtml ?? ""}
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
    body.querySelectorAll(".lux-brand-news-copy img").forEach((image) => {
      if (image.closest("a, button")) return;
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.readerImage = record?.imageOriginals?.[image.getAttribute("src")] || image.src;
      button.setAttribute("aria-label", lang === "zh" ? `放大查看：${image.alt}` : `View full size: ${image.alt}`);
      image.replaceWith(button);
      button.append(image);
    });
  };
  return {eventView, newsView};
}
