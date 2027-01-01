function renderLuxBrandPanels({
  events, brandNews, eventMount, mapMount, newsMount, lang, localized, escapeHtml,
  formatEmphasis, formatTitle, editorial, pageHref, eventHref, newsHref, renderEvent,
}) {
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
              ${card || `<img loading="lazy" decoding="async" src="${escapeHtml(event.brandCardImage || event.cardImage || event.image)}" alt="${escapeHtml(event.imageAlt ?? (copy.cardTitle || copy.articleTitle))}">`}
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
            <img loading="lazy" decoding="async" ${item.imageSrcset ? `srcset="${escapeHtml(item.imageSrcset)}" sizes="auto, (max-width: 767px) 100vw, 600px"` : ""} src="${escapeHtml(item.cardImage)}" alt="${escapeHtml(item.imageAlt ?? story.title)}">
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
}
