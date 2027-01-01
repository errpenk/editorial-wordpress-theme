function initLuxAboutStory({aboutMount, aboutArticle, aboutRendered, localized, escapeHtml}) {
  const aboutLabels = {
    view: localized("查看大图", "View Full Size"), previous: localized("查看上一张图片", "View previous image"),
    next: localized("查看下一张图片", "View next image"), slide: localized("左右滑动查看", "Slide left or right"),
    close: localized("关闭", "Close"), portrait: aboutArticle?.imageAlt,
    ...aboutArticle?.aboutPresentation?.labels,
  };
  const renderAboutStory = () => {
    if (aboutRendered || !aboutArticle) return;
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
