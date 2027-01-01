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
