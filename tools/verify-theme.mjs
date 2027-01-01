import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import styles from '../qa/styles.cjs';
const root = path.resolve(process.argv[2] || '.deploy','luxureat-static');
const walk = directory => fs.readdirSync(directory,{withFileTypes:true}).flatMap(item=>item.isDirectory()?walk(path.join(directory,item.name)):[path.join(directory,item.name)]);
const files=walk(root);
const render = styles(root);
for (const name of ['inner', 'article', 'product-list', 'home', 'blog-base', 'blog-reader']) {
  assert(!fs.existsSync(path.join(root, name + '.css')), 'Retired stylesheet still packaged: ' + name);
}
const cssBytes = files.filter(file => file.endsWith('.css')).reduce((n, file) => n + fs.statSync(file).size,
  fs.statSync(path.join(root, 'style-index.json')).size);
assert(cssBytes < 950000, 'CSS and style index exceed package budget: ' + cssBytes);
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
assert(!files.some(file=>/\/assets\/(?:data|documents)\//.test(file)), 'No bundled content catalogs or business documents.');
assert(files.filter(file=>/\/assets\/media\//.test(file)).every(file=>file.endsWith('.svg')), 'Only fixed UI vectors may remain under theme media.');
assert(!files.some(file=>/(?:seed|presentation-manifest|content-preparation|editorial-data|catalog-manifest)/.test(file)), 'Migration payloads have retired from the production package.');
for(const file of files.filter(file=>/\/pages\/.*\.php$/.test(file))){
 const text=fs.readFileSync(file,'utf8');const body=text.match(/<!-- lux:header:end -->([\s\S]*?)<!-- lux:footer:start -->/);
 assert(body&&body[1].trim()==='',`Managed page has no source body: ${file}`);
}
assert.equal(files.filter(file=>/\/pages\/.*\.php$/.test(file)).length,30);
assert.equal(files.filter(file=>/\/layouts\/.*\.php$/.test(file)).length,10);
assert(!files.some(file => /[/]assets[/]fonts[/](?:chinese[/]|KingHwa|LuxurEatZhiSong)/i.test(file)), 'Chinese text uses system fonts.');
for (const file of files.filter(file => /[.](?:php|css|js)$/.test(file))) {
  assert(!/KingHwa|ZhiSong|fonts[/]chinese[/]|lux-web-heading-/i.test(fs.readFileSync(file, 'utf8')), 'Retired font reference: ' + file);
}
const versions = read('asset-versions.php');
for (const name of ['integration.css','assets/css/buttons.css','assets/fonts/LuxText-Regular.woff2', 'assets/fonts/LuxDisplay-Regular.woff2']) {
 const hash = createHash('sha256').update(fs.readFileSync(path.join(root, name))).digest('hex').slice(0,12);
 assert(versions.includes("'" + name + "' => '" + hash + "'"), name + ' version must match final bytes');
}
const scripts = new Map([...versions.matchAll(/'assets\/js\/([^']+)\.js' => '([a-f0-9]+)'/g)].map(([,name,v]) => [name,v]));
for (const group of [['core','product-covers','engagement'], ['academy','journal'],
                     ['products','product-3d','product-3d-tin','product-3d-pasta','product-3d-jar','product-3d-gl','product-model-caviar','product-model-jar','product-model-pasta']]) {
  assert(group.every(name => scripts.has(name) && scripts.get(name) === scripts.get(group[0])), 'Version mismatch in ' + group[0]);
}
for (const name of ['home-interactions','search','chat','brand','gallery']) {
  const hash = createHash('sha256').update(read('assets/js/' + name + '.js')).digest('hex').slice(0,12);
  assert.equal(scripts.get(name), hash, name + ' should only update when its bytes change');
}
const guide = read('assets/js/purchase-guide.js');
assert(guide.includes('.photo-pan img{') && guide.includes('var(--lux-sans') && guide.includes('@keyframes slide-in') &&
  !guide.includes('__LUXUREAT_GUIDE_CSS__') && !guide.includes('createElement("link")'),
  'The deferred guide must include its shadow styles without waiting for another stylesheet.');
const functions = files.filter(file => file.endsWith('.php')).map(file => fs.readFileSync(file, 'utf8')).join('\n');
assert(!/reading-metadata-upgrade\.php|luxureat_upgrade_reading_metadata/.test(functions),
  'Style updates must not run the legacy news and product metadata migration.');
assert(functions.includes('luxureat_static_seo_catalog(false)')&&functions.includes("'layouts/'"),'Article routes derive from current native identities.');
assert(functions.includes('JSON_HEX_TAG'),'Native JSON-LD remains safe inside script tags.');
assert(!functions.includes('assets/data/'),'There is no source content-data URL fallback.');
for(const file of files.filter(file=>file.endsWith('.php')))assert(!/assets\/media\/[^'"\s<>]+\.(?:webp|png|jpe?g|avif|mp4|m4v)/i.test(fs.readFileSync(file,'utf8')),`No PHP business-media source fallback: ${file}`);
for(const name of ['content-runtime.php','native-seo.php','root-metadata.php','legacy-media.php','native-links.php'])assert(fs.existsSync(path.join(root,name)),name+' is required');
assert(fs.statSync(path.join(path.dirname(root),'luxureat-static-theme.zip')).size>0,'Theme archive exists');
console.log(`PASS native visual theme: 30 empty page shells, 10 reusable reader layouts, native routes/SEO/media, no bundled content/media migration payloads (${files.length} files).`);
assert(functions.includes('data-lux-home-styles') && !functions.includes('/home-first.css'), 'Keep the homepage cascade together.');
const {home: full} = render('index');
assert(Buffer.byteLength(full) < 335000, 'Homepage CSS exceeds budget.');
const consent = read('assets/js/home-consent.js');
assert(consent.length < 2400 && !/<\/script|luxAnalyticsLoaded|loadAnalytics/i.test(consent),
  'Consent bootstrap must be safe to inline without analytics.');
assert(consent.includes('lux-welcome-pending') && consent.includes('--lux-cookie-height') &&
  full.includes('--campaign-reserve:calc(var(--lux-cookie-height, 0px)') &&
  full.includes(':not(:has(>.lux-welcome[open]))'),
  'Only visible consent banners may reserve space in the first viewport.');
for (const lang of ['en', 'zh']) {
  const page = read('pages/' + lang + '/index.php');
  const start = page.indexOf('home-consent.js');
  assert(start > page.indexOf('<body ') && start < page.indexOf('<!-- lux:header:end -->'),
    'Mount the banner before WordPress inserts the homepage hero.');
}
for (const selector of ['.lux-welcome-card', '.lux-home-hero', '.lux-menu', '.lux-cookie-banner', '.lux-home-inline-newsletter', '.lux-home-exhibitions']) {
  assert(full.includes(selector), 'Missing initial style ' + selector);
}
assert(full.includes('.lux-reader') && full.includes('.lux-footer'), 'Interactive and footer styles must survive the homepage build.');
assert(!full.includes('.lux-academy-page .lux-academy-sidebar'), 'Separate non-home components from the homepage.');
for (const selector of ['.lux-product-catalog:not(.is-list){', '.lux-recipe-theme{', '.lux-reader-archive-grid{']) {
  assert(!full.includes(selector), 'Non-home component in initial cascade: ' + selector);
}
for (const selector of ['.lux-event-frame', '.lux-partnership-lightbox', '.lux-about-program-media', '.lux-search', '.lux-footer-modal']) {
  assert(full.includes(selector), 'Missing shared component: ' + selector);
}
for (const selector of ['.lux-contact-action{display:none', '.lux-event-carousel-controls button{', '.lux-market-pagination',
                        '.lux-home-hero-content>.lux-page-intro', '.lux-page-hero-subtitle{', '.lux-reader-share :is(button,a){']) {
  assert(full.includes(selector), 'Home controls and shared selector groups must survive pruning: ' + selector);
}
for (const [file, selector] of [['assets/css/buttons.css', 'main:has(>.lux-contact-hero){'], ['assets/css/buttons.css', '#private-label{'],
                                ['integration.css', '.lux-map-reset{'], ['integration.css', '.lux-news-grid{']]) {
  assert(!full.includes(selector) && read(file).includes(selector), 'Keep inner-page layouts in their own sheets: ' + selector);
}
assert(read('.htaccess').includes('Cache-Control') && !read('.htaccess').includes('html|php'), 'Only cache theme assets.');
console.log('PASS first viewport styles, shared interactions and static cache bundle.');

const heroLinks = read('blog-hero-links.js');
assert(heroLinks.includes('.lux-page-hero-content') && heroLinks.includes('lux-content-link-arrow'));
assert(!/<\/script|MutationObserver|luxArticleReaderHref/i.test(heroLinks) && heroLinks.length < 2600);
const {base: blogBase, reader: blogReader} = render('blog');
const seasonal = read('assets/js/welcome.js');
assert(guide.includes('height:100dvh') && guide.includes('max-width:100%') && guide.includes('aria-controls="purchase"'),
  'The shopping bag opens a responsive, full-height order drawer.');
assert(seasonal.includes('showModal') && seasonal.includes('aria-labelledby') &&
  !seasonal.includes('lux-seasonal-banner') && !full.includes('.lux-seasonal-banner') &&
  !guide.includes('lux:purchase-ready') && !seasonal.includes('openPurchase'),
  'Campaigns must open in their own dialog, without an inline row or automatic purchase drawer.');
for (const selector of ['.lux-welcome-card', '.lux-academy-page', '.lux-academy-card', '.lux-reader-copy', '.lux-reader-related-grid', '.lux-reader-related-media', '.lux-search', '.lux-footer']) {
  assert(blogReader.includes(selector), 'Missing blog listing or dialog style ' + selector);
}
assert(!blogReader.includes('.lux-home-hero{') && !blogReader.includes('.lux-product-catalog:not(.is-list){'));
assert(blogBase.length > 0 && Buffer.byteLength(blogBase + blogReader) < 250000, 'Bound the blog CSS payload');
for (const lang of ['en', 'zh']) {
  const page = read('pages/' + lang + '/blog.php');
  assert(page.indexOf('data-lux-blog-links') > page.indexOf('<!-- lux:footer:start -->') && page.includes('/blog-hero-links.js'));
  assert(page.includes('luxureat_prepare_blog_styles()') && page.includes("luxureat_blog_styles('base')"));
  assert(!read('layouts/' + lang + '/blog.php').includes('luxureat_prepare_blog_styles()'));
}
console.log('PASS blog listing styles and reader isolation.');

// The two listing bundles and the two specialized English font sets keep
// their individual delivery paths. Verify all other pages and native readers.
for (const file of files.filter(file=>/\/(?:pages|layouts)\/.*\.php$/.test(file))) {
  const page = fs.readFileSync(file, 'utf8');
  if (file.includes('/en/')) {
    if (!/\/pages\/en\/(?:index|china-market-insights)\.php$/.test(file)) {
      assert(page.includes('luxureat_english_font_head()'), file);
    }
    assert(page.includes('luxureat_early_page_assets(') && !page.includes('MaterialSymbolsOutlined-subset.ttf?v='), file);
  }
  if (/\/pages\/(?:zh|en)\/(?:index|blog)\.php$/.test(file)) continue;
  for (const name of ['tailwind-site', 'newsletter']) {
    assert(page.includes("luxureat_inline_style('" + name + "')") && !page.includes('/' + name + '.css?'), file);
  }
}
for (const name of ['reader-share', 'product-compare']) {
  assert(read('assets/js/' + name + '.js').includes('data-lux-sheet'), 'Recognize already inlined controls: ' + name);
}
assert(!/<\/script/i.test(read('assets/js/welcome.js')));
console.log('PASS bilingual first-view styles, script helpers and shared controls.');

for (const [route, selector] of [['product', '.lux-product-gallery'], ['gallery', '.lux-gallery-page'],
                                 ['certification', '.lux-cert-award-dialog'], ['contact', '.lux-contact-form']]) {
  const {integration} = render(route);
  for (const required of [selector, '.lux-welcome-card', '.lux-reader-body', '.lux-search', '.lux-reader-copy', '.lux-footer']) {
    assert(integration.includes(required), 'Missing layout or dialog on ' + route + ' ' + required);
  }
  assert(!integration.includes('.lux-home-hero{'), 'Home layout on ' + route);
}
console.log(`PASS inline inner cascade and shared dialogs (${cssBytes} bytes of CSS and index packaged).`);
