const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');
const {gzipSync} = require('node:zlib');

const dir = process.argv[2] || path.join(__dirname, '../.deploy/luxureat-static');
const render = require('./styles.cjs')(dir);
const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
const full = read('integration.css');

// A declaration only matches within the same complete selector, media query,
// keyframe and layer path. Include standalone at-rules such as layer order.
function cascade(css) {
  const values = [];
  postcss.parse(css).walk(node => {
    if (node.type !== 'decl' && !(node.type === 'atrule' && !node.nodes)) return;
    const scope = [node.toString()];
    for (let parent = node.parent; parent.type !== 'root'; parent = parent.parent) {
      scope.unshift(parent.selector ?? [parent.name, parent.params]);
    }
    values.push(JSON.stringify(scope));
  });
  return values;
}
const original = cascade(full);
const compressedLimit = gzipSync(full).length * .85;

// The previous uncompressed inner, product and article files in bytes.
const innerLimit = 301872 * .75, productLimit = 225550 * .9, articleLimit = 213850 * .9;
function check(route, required, limit, detail = null) {
  const {integration: css} = render(route, detail);
  const label = route + (detail === null ? '' : ' detail');
  let cursor = 0;
  for (const entry of cascade(css)) {
    const index = original.indexOf(entry, cursor);
    assert(index >= 0, label + ' changed or reordered ' + entry);
    cursor = index + 1;
  }
  assert(!/<\/style|@import|url\((?!data:|"data:|"assets\/)/i.test(css), label + ' unsafe or unresolved URL');
  const classes = new Set(css.match(/\.lux-[\w-]+/g));
  for (const name of [...required, 'search-dialog', 'footer', 'welcome-card']) {
    assert(classes.has('.lux-' + name), label + ' missing ' + name);
  }
  const bytes = Buffer.byteLength(css);
  assert(bytes <= limit, label + ' CSS exceeds budget (' + bytes + ' bytes)');
  assert(gzipSync(css).length < compressedLimit, label + ' compressed CSS exceeds budget');
}

const pages = {
  index: ['home-hero'], contact: ['contact-form', 'contact-results'], certification: ['cert-card', 'cert-award-dialog'],
  blog: ['academy-page', 'academy-card'], recipe: ['recipe-theme', 'recipe-topic-grid'],
  cooperation: ['collab-mosaic'], gallery: ['gallery-page', 'gallery-dialog'],
  'about-us': ['about-story', 'about-lightbox'], brand: ['news-grid', 'brand-news-media'], new: ['new-hero', 'new-filmstrip'],
  'china-market-insights': ['market-insights-page'], 'import-export-services': ['import-export-page'],
  'our-vision': ['vision-page']
};
for (const [route, required] of Object.entries(pages)) check(route, required, innerLimit);
const product = ['product-image-lightbox', 'recipe-product-link',
  'reader-body', 'gallery-dialog', 'cert-award-dialog', 'product-wechat', 'nav-flyout'];
check('product', [...product, 'caviar-search'], productLimit);
for (const route of ['product', 'product-caviar']) {
  check(route, [...product, 'product-gallery'], productLimit, '<main data-product-page-reader></main>');
}
const article = ['article-page', 'breadcrumb', 'reader-copy', 'reader-table-wrap', 'cms-prose'];
const readers = {
  blog: ['academy-reader'], recipe: ['recipe-video', 'recipe-reader'], brand: ['brand-news-reader', 'brand-news-media']
};
for (const [route, required] of Object.entries(readers)) {
  check(route, [...article, ...required], articleLimit, '<main data-text-entry="item" class="lux-article-page"></main>');
}
assert(render('unknown-page').integration === full, 'Unknown pages need the complete cascade');
assert(read('assets/css/product-compare.css').includes('.lux-compare-toggle'));
assert(read('assets/css/reader-share.css').includes('.lux-reader-share'));
console.log('PASS page and reader styles, shared controls, cascade, asset paths and CSS budgets.');

// Run the two possible cached helper versions in independent PHP processes.
const {execFileSync} = require('node:child_process');
const boot = read('functions.php');
assert(boot.indexOf("'/page-styles.php'") < boot.indexOf("'/style-compat.php'"));
for (const helper of ['luxureat_inline_style', 'luxureat_style_tag']) {
  const script = `define('ABSPATH', __DIR__);
    function ${helper}($name) { return '[' . $name . ']'; }
    require 'style-compat.php';
    echo luxureat_inline_style('integration'), luxureat_style_tag('buttons');`;
  assert.equal(execFileSync('php', ['-r', script], {cwd: dir, encoding: 'utf8'}), '[integration][buttons]');
}
