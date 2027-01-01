const {readScript} = require('../scripts/js-sources.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = readScript('products');
// The WordPress single-product template owns product quotes. JS only builds
// the generic empty-results link and updates a quote after a format change.
const quoteCode = source.slice(source.indexOf('const luxProductUrl'), source.indexOf('function renderLuxProductCatalog'));
const core = readScript('core');
const formatCode = core.slice(core.indexOf('document.addEventListener("change",'), core.indexOf('const luxIsMobile'));
const brand = fs.readFileSync('theme/assets/js/brand.js', 'utf8');
const prefillCode = brand.slice(brand.indexOf('  if (field("product_industry")) {'), brand.indexOf('  const shake ='));
for (const lang of ['zh', 'en']) {
  const base = `https://example.test/${lang === 'zh' ? '' : 'en/'}trade/`;
  const pages = {cooperation:{url:base}};
  const context = {URL, URLSearchParams, location: new URL('https://example.test/product/'), window:{LUXUREAT_SHARED:{pages}}};
  vm.runInNewContext(quoteCode + '\nthis.quoteHref = luxQuoteHref;', context);
  assert.equal(context.quoteHref(), base + '#inquiry');
  for (const url of [undefined, '', 'javascript:alert(1)', '//outside.test/']) {
    pages.cooperation.url = url;
    assert.equal(context.quoteHref(), '');
  }
  delete pages.cooperation;
  assert.equal(context.quoteHref(), '');
  const product = {title:'Current & "quoted" product', sku:'TEST<&001'};
  const href = base + '#inquiry&product=Current&sku=' + encodeURIComponent(product.sku) + '&format=125%20g';
  const quote = {href, dataset: {productQuote: 'Current & "quoted" product · SKU: TEST<&001'}};
  let change;
  const details = {};
  const summary = {querySelector: (selector) => selector.includes('quote-link') ? quote : {textContent: product.title}};
  const select = {selectedOptions: [{textContent: 'Small 25 g', dataset: {details: 'Current packaging details'}}], closest: (selector) => selector === '[data-product-formats]' ? {querySelector: () => details} : summary};
  vm.runInNewContext(formatCode, {URL, URLSearchParams, document: {addEventListener: (name, callback) => {change = callback;}}});
  change({target: {closest: () => select}});
  assert.equal(details.textContent, 'Current packaging details');
  assert.equal(new URLSearchParams(new URL(quote.href).hash.slice(1)).get('sku'), product.sku);
  assert.equal(new URLSearchParams(new URL(quote.href).hash.slice(1)).get('format'), 'Small 25 g');
  const input = {value: ''}; let scrolled = '';
  vm.runInNewContext(prefillCode, {URLSearchParams, location: {hash: new URL(quote.href).hash, search: ''}, isQuoteForm: true, field: () => input, document: {getElementById: (id) => ({scrollIntoView: () => {scrolled = id;}})}});
  assert.equal(input.value, 'Current & "quoted" product · SKU: TEST<&001 · Small 25 g');
  assert.equal(scrolled, 'inquiry');
}

// Follow saved catalogue URLs and activate keyboard/image controls using
// current WordPress URLs even when the editor changes the public slug.
for (const lang of ['zh','en']) {
  const key = lang + '-stable', url = 'https://example.test/shop/edited-slug/';
  const products = {[key]:{id:'stable', url}, bad:{url:'javascript:alert(1)'}};
  const page = new URL('https://example.test/product/#product-' + key);
  const events = {};
  const addEventListener = (name, fn) => {events[name] = fn;};
  let replaced, assigned;
  const context = {
    URL, URLSearchParams, location:Object.assign(page,{replace:href=>{replaced=href;},assign:href=>{assigned=href;}}),
    window:{LUXUREAT_PRODUCT_DATA:{products},addEventListener},
    document:{documentElement:{lang},querySelector:()=>null,readyState:'complete',addEventListener}
  };
  const nav = source.slice(source.indexOf('function initLuxProductDetails()'));
  vm.runInNewContext(quoteCode + nav,context);
  assert.equal(replaced,url);
  for (const id of ['bad','constructor','__proto__']) {
    replaced = '';
    page.hash = '#product-' + id;
    events.hashchange();
    assert.equal(replaced,'');
  }
  page.hash = '';
  page.search = '?product=stable';
  context.initLuxProductDetails();
  assert.equal(replaced,url);
  const trigger = {dataset:{productOpen:key},closest:()=>false,getAttribute:()=>'button'};
  const event = {target:{closest:()=>trigger}, preventDefault(){this.prevented=true;}, type:'keydown',key:'Enter'};
  events.keydown(event);
  assert(event.prevented && assigned===url);
  assigned = '';
  event.key='Escape'; events.keydown(event);
  assert.equal(assigned,'');
  event.type='click'; events.click(event);
  assert.equal(assigned,url);
  assigned = '';
  trigger.closest=()=>true;
  events.click(event);
  assert.equal(assigned,'','Links keep default browser actions');
}
assert(!source.includes('product.html') && !source.includes('lux-product-detail lux-reader'));
console.log('PASS native product controls, old bookmarks, current WordPress URLs, bilingual format change and quote prefill.');

// The preview measures the first faded row, without changing the table or its row groups.
const overview = source.slice(source.indexOf('function luxBindProductOverview('), source.indexOf('function initLuxProductDetails('));
for (const lang of ['zh', 'en']) {
  const rows = Array.from({length: 5}, () => ({offsetTop: 290}));
  const viewport = {style: {setProperty(key, value) { this[key] = value; }}, classList: {toggle(name, active) { this[name] = active; }, contains(name) { return this[name]; }}, append(node) { assert.equal(node, table); }};
  const toggle = {setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; }, addEventListener(key, fn) { this[key] = fn; }};
  const jump = new EventTarget();
  let resize, returned = false;
  const table = {isConnected: true, parentElement: {scrollIntoView() { returned = true; }},
    querySelectorAll: () => rows, before(view, button) { assert.equal(view, viewport); assert.equal(button, toggle); }};
  const body = {querySelector: key => key === '.lux-product-summary-table > table' ? table : null};
  const context = {location: {hash: '#lux-product-information'}, document: {createElement: tag => tag === 'button' ? toggle : viewport},
    ResizeObserver: class { constructor(fn) { resize = fn; } observe(node) { assert.equal(node, table); } }};
  vm.runInNewContext(overview, context);
  context.luxBindProductOverview(body, lang);
  assert.equal(toggle.click, undefined, 'Short tables stay fully visible');
  rows.push({offsetTop: 380});
  context.luxBindProductOverview({querySelector: key => key === '.lux-format-overview' ? jump : body.querySelector(key)}, lang);
  assert.equal(toggle.click, undefined, 'All packaging formats remain visible');
  context.luxBindProductOverview(body, lang);
  resize();
  assert.equal(viewport.style['--preview-height'], '290px');
  rows[4].offsetTop = 426;
  resize();
  assert.equal(viewport.style['--preview-height'], '426px');
  assert.equal(toggle['aria-controls'], viewport.id);
  assert(!returned && toggle['aria-expanded'] === 'false', 'Start with four visible rows and a faded preview');
  assert(viewport.classList.contains('is-collapsed'));
  assert.deepEqual(rows.map(row => !!row.inert), [false, false, false, false, true, true]);
  assert.match(toggle['aria-label'], lang === 'zh' ? /展开/ : /Expand/);
  jump.dispatchEvent(new Event('click'));
  assert.equal(toggle['aria-expanded'], 'false', 'Jumping to the preview must not expand it');
  toggle.click();
  assert.equal(toggle['aria-expanded'], 'true');
  assert(!viewport.classList.contains('is-collapsed'));
  assert.match(toggle['aria-label'], lang === 'zh' ? /收起/ : /Collapse/);
  assert(!rows.some(row => row.inert));
  jump.dispatchEvent(new Event('click'));
  assert.equal(toggle['aria-expanded'], 'true', 'Jumping preserves a manually expanded overview');
  toggle.click();
  assert(returned && toggle['aria-expanded'] === 'false');
  assert(viewport.classList.contains('is-collapsed'));
  assert.deepEqual(rows.map(row => !!row.inert), [false, false, false, false, true, true]);
}

const copy = {'product-price-request':'Ask <us>', 'product-buy':'Current & buy', 'product-unavailable':'Sold out'};

// Only move shared, exact prefixes. Preserve the remaining per-option instructions.
const headingSource = source.slice(source.indexOf('function luxFormatHeading('), source.indexOf('function luxProductPurchasePanel('));
function compactNotes(notes) {
  const caption = {nodeType:3, textContent:'Choice'};
  const options = notes.map((details,i) => ({textContent:(i+1)*20 + ' g', dataset:{details}}));
  const select = {options, selectedOptions:[options[1]], closest:()=>({firstChild:caption})};
  const note = {textContent:notes[1]};
  vm.runInNewContext(headingSource + 'luxFormatHeading(select, note);', {select,note,Node:{TEXT_NODE:3}});
  return [caption.textContent, note.textContent, ...options.map(item=>item.dataset.details)];
}
assert.deepEqual(compactNotes(['Unit size is 20 g. A','Unit size is 40 g. B']), ['Unit size','B','A','B']);
assert.deepEqual(compactNotes(['单份重量 20 g。','单份重量 40 g。B']), ['单份重量','B','','B']);
for (const notes of [['A 20 g.','B 40 g.'],['A 120 g.','A 40 g.'],['A 20 g.','A 40 g pack only.']]) {
  assert.deepEqual(compactNotes(notes), ['Choice',notes[1],...notes]);
}

// Scroll to real card edges, including the last partial group. WebKit can
// otherwise reverse direction when the next click starts between snap points.
{
  const nav = source.slice(source.indexOf('function luxBindRecentNav'), source.indexOf('function luxPageRecommendations'));
  const control = dataset => ({dataset, setAttribute(key, value) { this[key] = value; }, getAttribute(key) { return this[key]; }});
  const arrows = ['-1','1'].map(productRecentScroll => control({productRecentScroll}));
  const dots = Array.from({length:5}, (_,i) => control({recentPage:String(i)}));
  const targets = [];
  let click, reduced = false;
  const grid = {
    scrollLeft:0,
    get firstElementChild() { return this.children[0]; },
    scrollTo({left, behavior}) { targets.push(left); this.scrollLeft = left; assert.equal(behavior, reduced ? 'instant' : 'smooth'); }
  };
  const detail = {
    querySelector: () => grid,
    querySelectorAll: selector => selector === '[data-recent-page]' ? dots : arrows,
    addEventListener(type, fn) { assert.equal(type, 'click'); click = item => fn({target:{closest: () => item}}); }
  };
  const sync = vm.runInNewContext(nav + 'luxBindRecentNav(detail);', {detail, matchMedia: () => ({matches:reduced})});
  function layout(count, width, columns) {
    grid.clientWidth = width;
    const stride = (width + 1) / columns;
    grid.children = Array.from({length:count}, (_,i) => ({offsetLeft:17 + Math.round(i * stride), offsetWidth:Math.round(stride - 1)}));
    grid.scrollWidth = Math.max(width, Math.round(count * stride - 1));
    grid.scrollLeft = 0;
    sync();
  }
  layout(10, 1324, 3);
  assert(arrows[0].disabled && !arrows[1].disabled);
  for (const dir of [1,1,1,1,0,0,0,0]) { click(arrows[dir]); sync(); }
  assert.deepEqual(targets.splice(0), [1325,2650,3092,2650,1325,0]);
  reduced = true;
  layout(9, 390, 2);
  click(dots[4]); sync();
  assert.equal(dots[4]['aria-current'], 'true');
  assert(arrows[1].disabled);
  click(dots[1]); sync();
  assert.deepEqual(targets, [1369,391]);
  assert.equal(dots[1]['aria-current'], 'true');
  for (const width of [720,721]) {
    layout(10, width, 2);
    grid.scrollLeft = Math.round(1.5 * (width + 1));
    sync();
    assert.equal(dots[1]['aria-current'], 'true', 'Half-pixel rounding must not move the page indicator');
  }
  layout(2, 390, 2);
  assert(arrows.every(button => button.disabled));
}

// Fix the random draws for deterministic recommendations.
(async () => {
  for (const lang of ['zh', 'en']) {
    const current = lang + '-current';
    const items = Object.fromEntries(['current', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'same-series', 'another-match'].map(id =>
      [lang + '-' + id, {id, title: 'Sample <' + id + '>', url: '/shop/' + id + '/', catalogOnly: true, thumbnail:'/sample.webp',
        series: ['current', 'same-series', 'another-match'].includes(id) ? 'matching' : ''}]));
    items[(lang === 'zh' ? 'en' : 'zh') + '-other'] = {id:'other',title:'Wrong language'};
    items[lang + '-invalid'] = {id:'different',title:'Invalid product'};
    items[lang + '-missing'] = {id:'missing',title:'Unpublished'};
    items[lang + '-external'] = {id:'external',title:'External',url:'https://other.example.test/'};
    let calls = 0;
    let draw = 0;
    const context = {URL,location:new URL("https://example.test/"), Math: Object.assign(Object.create(Math), {random: () => draw}), window:{LUXUREAT_SHARED:{catalogEndpoint:'/catalog/' + lang + '/'}},
      fetch:async (url, options) => {
        assert.equal(url, '/catalog/' + lang + '/products');
        assert.equal(options.cache, 'no-store');
        return {ok:++calls > 1, json:async()=>({products:items})};
      }};
    vm.runInNewContext(source.slice(0,source.indexOf('function renderLuxProductCatalog')) +
      source.slice(source.indexOf('let luxProductIndexRequest'), source.indexOf('function luxBindRecentNav')), context);
    await assert.rejects(context.luxLoadProductIndex(lang));
    const [products, again] = await Promise.all([context.luxLoadProductIndex(lang), context.luxLoadProductIndex(lang)]);
    assert.equal(products, again);
    assert.equal(calls, 2, 'Retry succeeds and concurrent readers share the same request');
    assert.equal(Object.keys(products).length, 14);
    context.window.LUXUREAT_SHARED.copy = copy;
    const render = () => context.luxProductRecommendations(products, current, products[current], lang,
      vm.runInNewContext('luxProductLabels("' + lang + '")', context));
    const page = render();
    assert(!page.includes('data-product-open'), 'Recommendations should be ordinary WordPress links');
    assert.equal((page.match(/class="lux-product-recent-card"/g)||[]).length, 10);
    assert.equal((page.match(/class="lux-product-price is-inquiry"/g)||[]).length, 10);
    assert(page.includes('Ask &lt;us&gt;') && page.includes('Current &amp; buy'));
    context.window.LUXUREAT_SHARED.copy = {};
    assert.doesNotMatch(render(), /data-buy-soon|lux-product-price/);
    context.window.LUXUREAT_SHARED.copy = copy;
    assert(page.includes('href="/shop/same-series/"'));
    const ids = html => Array.from(html.matchAll(/class="lux-product-recent-media" href="\/shop\/([^/]+)\/"/g), m => m[1]);
    const first = ids(page);
    assert.equal(new Set(first).size, 10);
    assert.deepEqual(first.slice(0, 2), ['another-match', 'same-series']);
    draw = 0.999;
    const next = ids(render());
    assert.deepEqual(next.slice(0, 2), ['same-series', 'another-match']);
    assert.notDeepEqual(first.slice(2).sort(), next.slice(2).sort());
    assert(!next.includes('current') && !next.includes('other') && !next.includes('different'));
    const target = products[current];
    const match = products[lang + '-same-series'];
    Object.assign(target, {series:'', category:'sample', brand:'group', typeKey:'sample-type'});
    Object.assign(match, {series:'', category:'sample', brand:'group', typeKey:'sample-type'});
    Object.assign(products[lang + '-one'], {category:'sample',brand:'other',typeKey:'other'});
    assert.equal(ids(render())[0], 'same-series');
    target.brand = match.brand = '';
    assert.equal(ids(render())[0], 'same-series');
    for (const item of Object.values(products)) Object.assign(item, {series:'large'});
    match.series = 'other';
    draw = 0;
    const full = ids(render());
    assert.equal(new Set(full).size, 10);
    assert(!full.includes('same-series') && !full.includes('current'));
    assert.deepEqual(ids(context.luxProductRecommendations({[current]:target,[lang + '-same-series']:match}, current,target,lang,{recent:'More',detail:'Details',add:'Buy'})), ['same-series']);
    assert(!page.includes('/current/') && !page.includes('<same-series>'));
    assert.equal(context.luxProductRecommendations({[current]:products[current]},current,products[current],lang,{}),'');
  }
  console.log('PASS product recommendations, permalink links, language, identity, randomized series priority, inquiry styling and retry.');
})().catch(error=>{console.error(error);process.exitCode=1;});
