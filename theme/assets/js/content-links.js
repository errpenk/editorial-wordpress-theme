// Editorial links share one treatment; navigation and purchase controls keep their own UI.
const luxEditorialLinkSelector = 'p a[href], li a[href], blockquote a[href], .lux-cms-prose a[href], .lux-brand-news-source[href], .lux-brand-news-copy a[href], .lux-reader-copy a[href], .lux-reader-article-links a[href], .lux-recipe-product-link[href], .lux-product-downloads a[href]';
// Keep links within sentences, lists and tables inline. A stand-alone reference
// may have a short label and punctuation around one or more WordPress links.
const styleLuxReference = paragraph => {
  paragraph.classList.toggle('lux-further-reading', /^(?:延伸阅读|Further reading)\s*[:：]/i.test(paragraph.textContent.trim()));
  const anchors = [...paragraph.querySelectorAll('a[href]')];
  if (!anchors.length || paragraph.closest('table, li, nav, form, figure') || paragraph.querySelector('img, video, button')) return;
  if (anchors.some(link => !/^https?:$/.test(link.protocol))) return;
  const caption = anchors.reduce((text, link) => text.replace(link.textContent, '@'), paragraph.textContent).trim();
  const references = caption.replace(/^(?:(?:延伸阅读|也可以试试|Further reading|You may also enjoy)\s*[:：]|另可查看|另有|参阅|See(?: also| the)?|Also available in the|Further reading includes the)\s*/i, '');
  const reference = /^@(?:\s*(?:[·、,]|和|and)\s*(?:the\s+)?@)*\s*[。.]?$/i.test(references);
  paragraph.classList.toggle(paragraph.closest('.lux-product-story') ? 'lux-product-reference' : 'lux-editorial-reference', reference);
  paragraph.classList.toggle('has-multiple-links', reference && anchors.length > 1);
};
const styleLuxEditorialLinks = (root = document) => {
  const referenceParagraphs = '.lux-brand-news-copy p, .lux-reader-copy p, .lux-cms-prose p, .lux-event-reader-copy p, .lux-product-story p';
  const paragraph = root.closest?.(referenceParagraphs);
  if (paragraph) styleLuxReference(paragraph);
  root.querySelectorAll(referenceParagraphs).forEach(styleLuxReference);
  const links = [...(root.matches?.(luxEditorialLinkSelector) ? [root] : []), ...root.querySelectorAll(luxEditorialLinkSelector)];
  styleLuxInlineLinks(links);
};
const styleLuxInlineLinks = links => {
  links.forEach((link) => {
    if (link.classList.contains('lux-content-link') || link.closest('#wpadminbar, footer, .lux-header, .lux-footer, .lux-product-purchase, .lux-home-process-card-link, .lux-academy-card, .lux-product-recent-card, .lux-home-core-brand-nav') || link.querySelector('img, picture, video, figure') || !/^https?:$/.test(link.protocol)) return;
    // Recipe tables can group inline references in a nav. Framed actions keep their own borders.
    const nav = link.closest('nav');
    const action = link.closest('.lux-reader-article-links, .lux-product-downloads');
    if (link.origin === location.origin && !action && (!nav || link.matches('.lux-recipe-data .lux-recipe-product-link'))
        && !link.closest('.lux-service-detail-list, .wp-block-button__link, .lux-button, .button, [role="button"], [download], p:is(.lux-product-reference,.lux-editorial-reference):not(.has-multiple-links)')) {
      link.classList.add('lux-internal-link');
    }
    if (nav && !action) return;
    link.classList.add('lux-content-link');
    link.querySelectorAll('svg').forEach((icon) => icon.remove());
    for (const text of link.childNodes) if (text.nodeType === 3) text.textContent = text.textContent.replace(/\s*↗\s*$/, '');
    const arrow = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    arrow.setAttribute('class', 'lux-lucide lux-content-link-arrow');
    arrow.setAttribute('viewBox', '0 0 24 24');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.innerHTML = '<path d="M7 17 17 7M7 7h10v10"/>';
    const text = [...link.childNodes].reverse().find(node => node.nodeType === 3 && node.textContent.trim());
    const ending = text?.textContent.match(/([A-Za-z0-9][A-Za-z0-9?!.:’'‑-]*|[^\s])\s*$/u);
    if (ending) {
      const tail = document.createElement('span');
      tail.className = 'lux-content-link-end';
      tail.textContent = ending[0];
      text.textContent = text.textContent.slice(0, ending.index);
      tail.appendChild(arrow);
      link.appendChild(tail);
    } else link.appendChild(arrow);
  });
};
styleLuxEditorialLinks();
new MutationObserver((records) => records.forEach(({addedNodes}) => addedNodes.forEach((node) => {
  if (node instanceof Element) styleLuxEditorialLinks(node);
}))).observe(document.body, {childList:true, subtree:true});

// Published WordPress pages have a complete server-rendered body. Resolve the
// old share fragments on arrival, and leave ordinary links to the browser.
if (window.LUXUREAT_WP_CONTENT) {
  const language = document.documentElement.lang.startsWith('zh') ? 'zh' : 'en';
  const pages = window.LUXUREAT_SHARED?.pages || {};
  const internal = href => {
    if (typeof href !== 'string' || !href.trim()) return '';
    try {
      const url = new URL(href, location.href);
      if (url.origin === location.origin && /^https?:$/.test(url.protocol)) return url.href;
    } catch { /* No public destination. */ }
    return '';
  };
  const page = key => internal(pages[key]?.url);
  const onPage = (url, key) => {
    const href = page(key);
    return href && new URL(href).pathname === url.pathname;
  };
  const fragment = (key, hash) => {
    const href = page(key);
    return href && href.split('#')[0] + '#' + hash;
  };
  // The article index may be attached after this deferred script or fetched
  // on demand. A WordPress permalink always wins over a historical slug.
  const articleFor = id => window.LUXUREAT_ACADEMY_DATA?.articles?.[id] ?? window.LUXUREAT_ARTICLE_DATA?.articles?.[id];
  const newsFor = id => window.LUXUREAT_BRAND_NEWS?.find(item => item.id === id);
  const pageFor = id => {
    if (!/^(?:zh|en)-[a-z0-9-]+$/.test(id || '')) return '';
    const article = articleFor(id);
    if (article && 'url' in article) return internal(article.url);
    if (/^(?:zh|en)-(?:academy|recipe)-/.test(id)) return '';
    return id.startsWith(language + '-') ? fragment('about-us', 'reader-' + id) : '';
  };
  window.luxTextPageHref = pageFor;
  // Only a bookmarked URL can require a lookup outside the current index.
  // Never synthesize a slug when the record was removed or its URL cleared.
  const bookmark = async (kind, lang, id) => {
    const row = kind === 'news' ? newsFor(id) : articleFor(id);
    if (row && 'url' in row) return internal(row.url);
    try {
      const endpoint = window.LUXUREAT_WP_CONTENT + kind + '/' + lang + '/' + encodeURIComponent(id);
      const response = await (window.luxFetchContent || fetch)(endpoint, {cache:'no-store'});
      if (!response.ok) return '';
      const record = await response.json();
      return record.source === id && record.kind === kind && record.lang === lang ? internal(record.url) : '';
    } catch { return ''; }
  };
  const redirect = async () => {
    const url = new URL(location.href);
    let hash;
    try { hash = decodeURIComponent(url.hash); } catch { return; }
    const reader = /^#reader-((zh|en)-([a-z0-9-]+))$/.exec(hash);
    const params = new URLSearchParams(url.search);
    const legacy = /^\/(?:en\/)?(blog|recipe)\/?$/.exec(url.pathname)?.[1];
    const section = legacy || ['blog','recipe'].find(key => onPage(url, key));
    const key = section === 'blog' ? 'article' : 'recipe';
    let dest;
    if (reader) {
      const [, id, lang, suffix] = reader;
      if (suffix === 'academy-tartare' && lang === language) dest = fragment('blog', 'tartare');
      else if (suffix.startsWith('academy-')) dest = await bookmark('blog', lang, id);
      else if (suffix.startsWith('recipe-')) dest = await bookmark('recipe', lang, id);
      else if (!onPage(url, 'about-us')) dest = lang === language ? pageFor(id) : await bookmark('story', lang, id);
    } else if (/^#news-[a-z0-9-]+$/.test(hash) && (onPage(url, 'brand') || /\/(?:brand|news)\/?$/.test(url.pathname))) {
      dest = await bookmark('news', language, hash.slice(6));
    } else if (/^#event-[a-z0-9-]+$/.test(hash) && !onPage(url, 'brand') && !onPage(url, 'gallery') && !/\/gallery\/?$/.test(url.pathname)) {
      dest = fragment('brand', hash.slice(1));
    } else if (section && /^[a-z0-9-]+$/.test(params.get(key) || '')) {
      const slug = params.get(key);
      dest = section === 'blog' && slug === 'tartare' ? fragment('blog', 'tartare') :
        await bookmark(section, language, language + (section === 'blog' ? '-academy-' : '-recipe-') + slug);
    }
    if (!dest || location.href !== url.href) return;
    const target = new URL(dest);
    for (const [name,value] of params) {
      if (name !== 'article' && name !== 'recipe' && !target.searchParams.has(name)) target.searchParams.append(name,value);
    }
    if (target.href !== url.href) location.replace(target.href);
  };
  redirect();
  addEventListener('hashchange', redirect);

  const controls = '[data-reader-open], [data-reader-related], [data-reader-archive-item], [data-reader-archive], [data-news-open], [data-event-open]';
  const controlHref = el => {
    if (!el) return '';
    if (el.matches('a[href]') && el.getAttribute('href') !== '#') return internal(el.href);
    const data = el.dataset;
    if (el.hasAttribute('data-reader-archive')) return fragment('about-us','archive');
    if (/^[a-z0-9-]+$/.test(data.newsOpen || '')) return internal(newsFor(data.newsOpen)?.url);
    if (/^[a-z0-9-]+$/.test(data.eventOpen || '')) return fragment('brand', 'event-' + data.eventOpen);
    return pageFor(data.readerOpen || data.readerRelated || data.readerArchiveItem);
  };
  const enhance = root => {
    const links = [...(root.matches?.(controls) ? [root] : []), ...root.querySelectorAll(controls)];
    for (const el of links) {
      if (el.matches('a[href]')) {
        // Existing links are editorial. Only wire up explicit placeholders.
        if (el.getAttribute('href') !== '#') continue;
        const dest = controlHref(el);
        if (dest) el.href = dest;
      } else if (el.matches('button') && !el.closest('a, .lux-reader-loading') && !el.parentElement?.querySelector('[role=status]')) {
        const dest = controlHref(el);
        if (!dest) continue;
        const link = document.createElement('a');
        for (const attr of el.attributes) if (attr.name !== 'type') link.setAttribute(attr.name, attr.value);
        link.href = dest;
        link.append(...el.childNodes);
        el.replaceWith(link);
      }
    }
  };
  // Footer indexes follow this script on recipe and new-arrival pages.
  // Wait for their public records before resolving the original card buttons.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => enhance(document), {once:true});
  } else enhance(document);
  new MutationObserver(records => records.forEach(({addedNodes}) => addedNodes.forEach(node => {
    if (node instanceof Element) enhance(node);
  }))).observe(document.body, {subtree:true, childList:true});
  // Recreate list controls when Back has to reload the document instead of
  // restoring it from the browser's page cache. State belongs to this entry.
  if (['blog', 'recipe', 'brand'].some(key => onPage(location, key))) {
    if (performance.getEntriesByType('navigation')[0]?.type === 'back_forward') {
      window.luxReadingList = history.state?.luxReadingList;
    }
    document.addEventListener('click', event => {
      if (!event.target.closest(controls + ', .lux-reader-media, .lux-reader-card')) return;
      const nav = document.querySelector('.lux-blog-pager, [data-news-center] .lux-pagination, [data-recipe-library] .lux-pagination');
      const value = selector => document.querySelector(selector)?.value;
      const luxReadingList = {
        page: Number(nav?.querySelector('[aria-current=page]')?.dataset.page || nav?.querySelector('[data-jump]')?.value || 1),
        size: Number(nav?.querySelector('[data-size]')?.value),
        topic: document.querySelector('[data-academy-topic-filter].is-active')?.dataset.academyTopicFilter,
        query: value('[data-academy-search]'),
        panel: document.querySelector('[data-recipe-panel-open].is-active')?.dataset.recipePanelOpen,
        ingredient: value('[data-recipe-ingredient]'), region: value('[data-recipe-region]')
      };
      history.replaceState({...history.state, luxReadingList}, '');
    }, true);
  }
  // Legacy WordPress cards can wrap a button and an image in a non-link.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.target.closest('a, button, input, select, video, [contenteditable]')) return;
    const trigger = event.target.closest(controls) || event.target.closest('.lux-reader-media, .lux-reader-card')?.querySelector(controls);
    const dest = controlHref(trigger);
    if (!dest) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey) window.open(dest, '_blank', 'noopener');
    else location.assign(dest);
  });

  // Enhance the existing article in place. Named anchors in the published
  // content take precedence over generated table-of-contents anchors.
  const entry = document.querySelector('main[data-text-entry]');
  const aside = entry?.querySelector('.lux-reader-aside');
  if (aside) {
    const headings = [...entry.querySelectorAll('.lux-reader-copy :is(h2,h3)')];
    const toc = document.createElement('nav');
    toc.className = 'lux-reader-toc';
    toc.setAttribute('aria-label', language === 'zh' ? '目录' : 'Contents');
    for (const [i, heading] of headings.entries()) {
      if (!heading.id) heading.id = 'lux-reader-section-' + i;
      const link = document.createElement('a');
      link.href = '#' + encodeURIComponent(heading.id);
      link.textContent = heading.textContent.trim();
      toc.append(link);
    }
    if (headings.length > 1) aside.append(toc);
  }
} else {
// Legacy standalone HTML exports have no WordPress detail renderer.
const luxArticleReaderHref = (href) => {
  const url = new URL(href, location.href);
  if (url.origin !== location.origin) return null;
  const match = url.pathname.match(/^\/(en\/)?(blog|recipe|news)\/([a-z0-9-]+)\/?$/);
  if (!match) return null;
  const [, english, kind, slug] = match;
  const prefix = english ? '/en' : '';
  const lang = english ? 'en' : 'zh';
  if (kind === 'blog' && slug === 'tartare') return `${prefix}/blog/#tartare`;
  return kind === 'news' ? `${prefix}/brand/#news-${slug}` : `${prefix}/${kind}/#reader-${lang}-${kind === 'blog' ? 'academy' : 'recipe'}-${slug}`;
};
// Carry the source through a real document navigation. Once claimed, it belongs
// to this history entry (including reload/Forward), not to a tab-wide URL stack.
(() => {
  const transferKey = 'luxureat.link-arrival';
  const documentUrl = (url) => url.origin + url.pathname.replace(/\/$/, '') + url.search;
  const panelFor = (url) => {
    if (/^\/(?:en\/)?product\/[^/]+\/?$/.test(url.pathname) || /^#product-(?:zh|en)-/.test(url.hash) || url.searchParams.has('product')) return 'product';
    if (/^#(?:reader|news)-/.test(url.hash) || url.searchParams.has('article') || url.searchParams.has('recipe')) return 'reader';
    if (url.hash.startsWith('#event-') && !/\/gallery\/$/.test(url.pathname)) return 'reader';
    return '';
  };
  let arrival = history.state?.luxLinkArrival;
  try {
    const pending = JSON.parse(sessionStorage.getItem(transferKey));
    sessionStorage.removeItem(transferKey);
    const target = pending && new URL(pending.to);
    const from = window.navigation?.activation?.from;
    if (target && documentUrl(target) === documentUrl(location) && target.hash === location.hash &&
        ((from?.key && from.key === pending.sourceKey) || new URL(pending.from).origin === location.origin &&
          (!document.referrer || document.referrer === location.origin + '/' || documentUrl(new URL(pending.from)) === documentUrl(new URL(document.referrer))))) {
      arrival = { ...pending, to: location.href };
      history.replaceState({ ...history.state, luxLinkArrival: arrival }, '');
    }
  } catch { /* Native links also work without session storage. */ }

  let readerTrigger;
  const anchorPosition = (scope, link) => {
    if (!link || !scope.contains(link)) return {};
    if (link.dataset.readerRelated) {
      const related = link.dataset.readerRelated;
      const peers = [...scope.querySelectorAll('[data-reader-related]')].filter(node => node.dataset.readerRelated === related);
      return { related, occurrence: peers.indexOf(link), offset: link.getBoundingClientRect().top };
    }
    const peers = [...scope.querySelectorAll('a[href]')].filter(a => a.href === link.href);
    return { link: link.href, occurrence: peers.indexOf(link), offset: link.getBoundingClientRect().top };
  };
  window.luxReaderPosition = panel => ({ top: panel.scrollTop, ...anchorPosition(panel, readerTrigger) });

  // Images and web fonts can move the tapped link after the WordPress body mounts.
  // Keep that link at its previous viewport offset until the reader interacts again.
  let stopAligning;
  const alignAnchor = (scope, saved) => {
    stopAligning?.();
    if (!saved.link && !saved.related) return;
    const link = saved.related
      ? [...scope.querySelectorAll('[data-reader-related]')].filter(node => node.dataset.readerRelated === saved.related)[saved.occurrence]
      : [...scope.querySelectorAll('a[href]')].filter(a => a.href === saved.link)[saved.occurrence];
    if (!link) return;
    const url = location.href;
    const controller = new AbortController();
    const align = () => {
      if (controller.signal.aborted) return;
      if (!link.isConnected || location.href !== url) { stop(); return; }
      if (!link.getClientRects().length) return;
      const delta = link.getBoundingClientRect().top - saved.offset;
      if (Math.abs(delta) > 0.5) (scope === document ? window : scope).scrollBy({ top: delta, behavior: 'instant' });
    };
    const observer = new ResizeObserver(align);
    // History restoration and text wrapping can move a link without resizing the page.
    // Recheck the offset briefly, but yield immediately to any new reading input.
    const rechecks = [150, 500].map(delay => setTimeout(align, delay));
    const stop = () => {
      observer.disconnect();
      controller.abort();
      clearTimeout(timer);
      rechecks.forEach(id => clearTimeout(id));
    };
    const timer = setTimeout(stop, 8000);
    stopAligning = stop;
    for (const type of ['pointerdown', 'touchstart', 'wheel', 'keydown', 'pagehide']) {
      window.addEventListener(type, stop, { capture: true, passive: true, signal: controller.signal });
    }
    observer.observe(scope === document ? document.body : scope.firstElementChild || scope);
    scope.addEventListener('load', align, { capture: true, signal: controller.signal });
    document.fonts?.ready.then(align);
    align();
    requestAnimationFrame(align);
  };
  window.luxRestoreReaderPosition = (panel, saved) => {
    panel.scrollTo({ top: saved.top, behavior: 'instant' });
    alignAnchor(panel, saved);
  };

  let departing;
  document.addEventListener('click', (event) => {
    // Product links in the guide's shadow root need the same return path as cards.
    const targetNode = event.target.id === 'purchase-tab' ? event.composedPath()[0] : event.target;
    const link = targetNode.closest?.('a[href]');
    // Related article cards are buttons. Save their visual offset before
    // the reader replaces the previous article with its loading state.
    readerTrigger = event.target.closest?.('[data-reader-related]') || link;
    if (!link || link.hasAttribute('data-product-category') || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
        (link.target && link.target !== '_self') || link.hasAttribute('download')) return;
    if (link.closest('[data-product-page-dismiss], #wpadminbar, [data-reader-open], [data-product-open], [data-event-open], [data-news-open]')) return;
    const url = new URL(link.href);
    if (url.origin !== location.origin ||
        /\/(?:wp-(?:admin|content|includes|json)|feed)(?:\/|$)|\/[^/]+\.[a-z0-9]+$/i.test(url.pathname)) return;

    const readerHref = luxArticleReaderHref(url.href);
    const isArticle = readerHref && !readerHref.endsWith('#tartare');
    let target = isArticle && !url.search && !url.hash ? new URL(readerHref, location.href) : url;
    const panel = link.closest('.lux-reader-body, .lux-product-body');
    if (documentUrl(target) === documentUrl(location)) {
      if (panelFor(target) === 'reader' && window.luxOpenTextFragment?.(target.hash, Boolean(panel?.classList.contains('lux-reader-body')))) {
        event.preventDefault();
        return;
      }
      if (!isArticle || documentUrl(url) === documentUrl(location)) return;
      target = url;
    }
    const destinationPanel = isArticle ? 'reader' : panelFor(target);
    const inContent = link.closest('main, [role="main"], .lux-cms-prose, .lux-reader-copy, .lux-brand-news-copy');
    const navigation = link.closest('nav, [role="navigation"], .lux-header, .lux-footer, #wpadminbar, [role="menu"]');
    const readingLink = Boolean(panel || (inContent && !navigation && url.pathname !== location.pathname));
    if (!destinationPanel && !readingLink) return;
    const scope = panel || document;
    const saved = {
      url: location.href, windowY: scrollY, top: panel?.scrollTop || 0,
      panel: panel?.classList.contains('lux-product-body') ? 'product' : panel ? 'reader' : '',
      ...anchorPosition(scope, link),
    };
    departing = {
      from: location.href, to: target.href, panel: destinationPanel, fromReader: Boolean(panel),
      readingLink, depth: readingLink ? Number(panel?.dataset.linkDepth || 0) + 1 : 0,
      sourceKey: window.navigation?.currentEntry?.key,
    };
    history.replaceState({ ...history.state, luxLinkScroll: saved }, '');
    event.preventDefault();
    location.assign(target.href);
  }, true);
  addEventListener('pagehide', () => {
    if (!departing) return;
    try { sessionStorage.setItem(transferKey, JSON.stringify(departing)); } catch {}
    departing = null;
  });

  // Older open articles may have recorded the canonical product as an ordinary page.
  if (arrival && document.querySelector('[data-product-page-reader]')) arrival.panel = 'product';
  window.luxUpdateReaderBack = (body, button, kind, localSteps = 0) => {
    const source = arrival?.panel === kind ? arrival : null;
    // Entries created by older themes only know that one reader link was followed.
    const depth = (source?.depth ?? Number(Boolean(source?.fromReader))) + localSteps;
    body.dataset.linkDepth = String(depth);
    button.hidden = depth < 1 || !(localSteps || source?.fromReader);
  };
  let closing = false;
  window.luxCloseLinkedPage = (panel = '') => {
    if (!arrival || (panel && arrival.panel !== panel)) return false;
    const original = new URL(arrival.to);
    if (documentUrl(original) !== documentUrl(location)) return false;
    if (closing) return true;
    closing = true;
    const nav = window.navigation;
    if (arrival.sourceKey && nav?.entries().some(entry => entry.key === arrival.sourceKey)) {
      nav.traverseTo(arrival.sourceKey).committed.catch(() => { closing = false; });
    } else history.back();
    return true;
  };

  const pageContent = document.querySelector('main, [role="main"]') || document.querySelector('body > section');
  if (arrival?.readingLink && !arrival.panel && pageContent && !document.querySelector('[data-text-entry], [data-product-page-reader]')) {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'lux-content-dismiss';
    close.textContent = document.documentElement.lang.startsWith('zh') ? '关闭' : 'Close';
    close.addEventListener('click', () => window.luxCloseLinkedPage());
    pageContent.prepend(close);
  }

  let restore;
  window.luxRestoreLinkPosition = (panel) => {
    if (!restore || restore.url !== location.href) return;
    if (restore.panel && !panel?.classList.contains('lux-' + restore.panel + '-body')) return;
    const saved = restore;
    restore = null;
    const scope = panel || document;
    window.scrollTo({ top: saved.windowY, behavior: 'instant' });
    if (panel) window.luxRestoreReaderPosition(panel, saved);
    else alignAnchor(scope, saved);
  };
  addEventListener('pageshow', (event) => {
    closing = false;
    if (!event.persisted && performance.getEntriesByType('navigation')[0]?.type !== 'back_forward') return;
    restore = history.state?.luxLinkScroll;
    if (!restore) return;
    requestAnimationFrame(() => {
      if (!restore) return;
      const panel = restore.panel && document.querySelector('.lux-' + restore.panel + '-body');
      if (panel && (!panel.clientHeight || panel.querySelector('.lux-reader-loading'))) return;
      window.luxRestoreLinkPosition(panel || null);
    });
  });
})();
}
