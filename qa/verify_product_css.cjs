const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const {gzipSync} = require('node:zlib');

const dir = process.argv[2] || path.join(__dirname, '../.deploy/luxureat-static');
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
const inner = read('inner.css'), product = read('product-list.css');
// Reconstruct the subset by deleting complete rules in source order. The
// final byte comparison also covers media queries, font faces and URLs.
function checkSubset(css, allowedRemoval, protectedSelector) {
  const original = postcss.parse(inner), kept = [];
  postcss.parse(css).walkRules(rule => kept.push(rule.toString()));
  // The section layer is for landing pages only. Reject any attempt to put
  // shared UI or reader rules in it, or to ship only a portion of the layer.
  assert(!css.includes('@layer lux-spacing.sections'));
  original.walkAtRules('layer', layer => {
    if (layer.params !== 'lux-spacing.sections') return;
    layer.walkRules(rule => {
      assert(!protectedSelector.test(rule.selector), rule.selector);
      assert(!/\.lux-(?:reader-body|reader-layout|cms-prose|header|footer|product-|search|welcome|dialog)/.test(rule.selector), rule.selector);
    });
    layer.remove();
  });
  let next = 0;
  original.walkRules(rule => {
    if (rule.toString() === kept[next]) { next++; return; }
    assert(rule.selectors.every(s => allowedRemoval.test(s) && !protectedSelector.test(s)), rule.selector);
    rule.remove();
  });
  original.walkAtRules(at => { if (at.nodes?.length === 0) at.remove(); });
  assert.equal(next, kept.length);
  assert(original.toString() === css, 'Retain the original cascade and asset paths');
  assert(gzipSync(css).length < gzipSync(inner).length * .85, 'Keep a meaningful transfer saving');
  assert(!/<\/style|@import|url\((?!data:|"data:|"assets\/)/i.test(css), 'Unsafe or unresolved inline URL');
}

const otherPage = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-(?:about|academy|blog|brand|channel|collab|contact|event|footprint|gallery|importer|journal|market|new|news|olive|partnership|recipe|recent|topic|vision)-/;
const shared = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-(?:about-lightbox|academy-reader|gallery-(?:viewer|dialog)|partnership-lightbox|brand-news-|event-(?:reader|gallery)|contact-form|recipe-(?:product-link|reader))/;
checkSubset(product, otherPage, shared);
const article = read('article.css');
checkSubset(article,
  /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-(?:products?|caviar|catalogue|about|channel|collab|collection|event|footprint|gallery|importer|market|vision)-/,
  /\.lux-(?:product-wechat|about-lightbox|gallery-(?:viewer|dialog)|event-(?:reader|gallery))/);
for (const name of ['article-page', 'breadcrumb', 'reader-copy', 'reader-table-wrap', 'recipe-video',
                    'brand-news-reader', 'brand-news-media', 'cms-prose', 'search', 'footer', 'welcome-card']) {
  assert(article.includes('.lux-' + name), 'Missing article style ' + name);
}
for (const selector of ['.lux-caviar-search', '.lux-product-gallery', '.lux-product-image-lightbox',
  '.lux-recipe-product-link', '.lux-reader-body', '.lux-gallery-dialog', '.lux-cert-award-dialog',
  '.lux-product-wechat', '.lux-search', '.lux-nav-flyout', '.lux-footer', '.lux-welcome-card']) {
  assert(product.includes(selector), 'Missing product or shared UI: ' + selector);
}
assert(read('assets/css/product-compare.css').includes('.lux-compare-toggle'));
assert(read('assets/css/reader-share.css').includes('.lux-reader-share'));
console.log('PASS product-list styles, shared controls, reader dialogs, cascade and asset paths.');
