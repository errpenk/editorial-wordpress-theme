const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('theme/assets/js/products.js', 'utf8');
// The product gallery and actions share one grid under the common reader header.
const hero = source.slice(source.indexOf('<section class="lux-product-hero">'), source.indexOf('\n        ${mediaRow}'));
assert.match(hero, /lux-product-gallery[\s\S]*lux-product-summary[\s\S]*id="lux-product-title"[\s\S]*lux-product-purchase/);
assert.doesNotMatch(hero, /product\.trailHtml/);
assert.match(source, /luxProductRecommendations\(products, id, product, lang, labels, false\)\}\s*<\/article>\s*\$\{product\.trailHtml/);
assert.match(hero, /lux-product-price\$\{product.catalogOnly \? " is-inquiry" : ""\}/);
assert.doesNotMatch(hero, /lux-reader-hero/);
assert.match(hero, /data-product-formats[\s\S]*class="lux-product-purchase"[\s\S]*class="lux-product-downloads"/);
assert(!hero.slice(0, hero.indexOf('class="lux-product-purchase"')).includes('lux-product-downloads'));
// Exercise the real URL builder, format-change handler and receiving quote form together.
const quoteCode = source.slice(source.indexOf('const luxQuoteDetails'), source.indexOf('function renderLuxProductCatalog'));
const core = fs.readFileSync('theme/assets/js/core.js', 'utf8');
const formatCode = core.slice(core.indexOf('document.addEventListener("change",'), core.indexOf('const luxIsMobile'));
const brand = fs.readFileSync('theme/assets/js/brand.js', 'utf8');
const prefillCode = brand.slice(brand.indexOf('  if (field("product_industry")) {'), brand.indexOf('  const shake ='));
for (const lang of ['zh', 'en']) {
  const base = `https://example.test/${lang === 'zh' ? '' : 'en/'}trade/`;
  const pages = {cooperation:{url:base}};
  const context = {URL, URLSearchParams, location: new URL('https://example.test/product/'), window:{LUXUREAT_SHARED:{pages}}};
  vm.runInNewContext(quoteCode + '\nthis.quoteHref = luxQuoteHref;', context);
  const product = {quoteUrl:base, title: 'Current & "quoted" product', sku: 'TEST<&001', unit: '125 g', formats: [{id:'small', label:'Small 25 g'}, {id:'large', label:'Large 125 g'}], defaultFormat: 'large'};
  const href = context.quoteHref(product);
  assert.equal(new URL(href).pathname, new URL(base).pathname);
  assert.equal(new URL(href).search, '');
  assert.equal(new URLSearchParams(new URL(href).hash.slice(1)).get('sku'), product.sku);
  assert.equal(new URLSearchParams(new URL(href).hash.slice(1)).get('format'), 'Large 125 g');
  assert.equal(new URLSearchParams(new URL(href).hash.slice(1)).get('product'), 'Current & "quoted" product · SKU: TEST<&001 · Large 125 g');
  assert.equal(context.quoteHref(), base + '#inquiry');
  for (const quoteUrl of [undefined, '', 'javascript:alert(1)', '//outside.test/']) {
    assert.equal(context.quoteHref({quoteUrl}), '');
  }
  delete pages.cooperation;
  assert.equal(context.quoteHref(), '');
  assert.equal(new URLSearchParams(new URL(context.quoteHref({quoteUrl:base, title: 'Current', unit: '125 g'})).hash.slice(1)).get('product'), 'Current · 125 g');
  for (const alternate of ['', ' (' + 'a'.repeat(115) + ')']) {
    const compact = context.quoteHref({quoteUrl:base, title: 'Current' + alternate + ' · 125\u00a0g', sku: 'TEST-001', unit: '125 g'});
    const values = new URLSearchParams(new URL(compact).hash.slice(1));
    assert.equal(values.get('product'), 'Current · 125 g · SKU: TEST-001');
    assert.equal(values.get('sku'), 'TEST-001');
    assert.equal(values.get('format'), '125 g');
  }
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

const loader = source.slice(source.indexOf('  let detailRequest ='), source.indexOf('    const labels = copy();', source.indexOf('  let detailRequest =')));
const close = source.slice(source.indexOf('  const close = () => {', source.indexOf('  let detailRequest =')), source.indexOf('\n  window.addEventListener("resize", syncRecentNav)'));
const listeners = source.slice(source.indexOf('  window.addEventListener("popstate",', source.indexOf('function initLuxProductDetails(')), source.indexOf('\n  const initialId ='));
const product = {id: 'current', title: 'Index title', bodySlots: {proseHtml: 'Old cached body', facts: []}};
const record = {source: 'en-current', lang: 'en', kind: 'product', product: {id: 'current', title: 'Current WP title', bodySlots: {proseHtml: '', facts: []}}};
function harness({response = record, ok = true, pending = false} = {}) {
  const navigations = [], calls = [], events = {};
  const context = {
    AbortController, products: {'en-current': structuredClone(product)}, lang: 'en',
    body: {innerHTML:'',focus(){}}, backButton:{},closeButton:{},copy:()=>({close:'Close'}),localized:(zh,en)=>en,luxEscapeProductHtml:s=>String(s),
    window: {LUXUREAT_WP_CONTENT: '/wp-json/luxureat/v1/content/', luxCloseLinkedPage: panel => { if (!context.linked) return false; context.closePanel = panel; return true; }, addEventListener: (key, fn) => {events[key] = fn;}},
    document: {body: {classList: {add() {}, remove() {}}}, addEventListener: (key, fn) => {events[key] = fn;}},
    location: {assign: url => navigations.push(url), hash: '', pathname: '/en/product/', search: ''}, history: {replaceState() {}},
    detail: {hidden: true, querySelector: selector => selector === '.lux-product-stage video' ? null : {hidden: true}}, imageLightbox: {open: false},
    openedByPush: false, currentProductId: '', productStack: [], shown: 0,
    fetch: (url, options) => {
      calls.push({url, options});
      const value = {ok, json: async () => response};
      if (!pending) return Promise.resolve(value);
      return new Promise(resolve => {context.resolve = () => resolve(value);});
    },
  };
  vm.createContext(context);
  vm.runInContext(loader + '\nshown++; };\n' + close + '\n' + listeners + '\nglobalThis.render = render;', context);
  return {context, calls, navigations, events};
}
(async () => {
  const passed = harness();
  await passed.context.render('en-current', true);
  assert.equal(passed.context.products['en-current'].title, 'Current WP title');
  assert.equal(passed.context.products['en-current'].bodySlots.proseHtml, '');
  assert.equal(passed.context.shown, 1);
  await passed.context.render('en-current', false);
  assert.equal(passed.calls.length, 2, 'Reopening must recheck current publication and body, even if a body is cached');
  assert.equal(passed.calls[0].url, '/wp-json/luxureat/v1/content/product/en/en-current');
  for (const id of ['__proto__', 'constructor', 'prototype', 'toString', 'en-missing', 'en-inherited']) {
    const invalid = harness();
    Object.setPrototypeOf(invalid.context.products, {'en-inherited': structuredClone(product)});
    await invalid.context.render(id, true);
    assert.equal(invalid.calls.length, 0, 'Unknown or inherited product keys must never request or mutate detail data');
    assert.equal(invalid.context.shown, 0);
    assert.equal(invalid.context.detail.hidden, true);
  }
  const malicious = {...record, product: {...record.product, ...JSON.parse('{"__proto__":{"polluted":true}}')}};
  const safe = harness({response: malicious});
  const original = safe.context.products['en-current'];
  const prototype = Object.getPrototypeOf(original);
  await safe.context.render('en-current', true);
  const updated = safe.context.products['en-current'];
  assert.equal(safe.context.shown, 1, 'Valid detail fields still render with a prototype-like JSON key');
  assert.equal(updated.title, 'Current WP title');
  assert.equal(updated.bodySlots.proseHtml, '');
  assert.equal(Object.getPrototypeOf(original), prototype);
  assert.equal(original.title, 'Index title', 'Merge must not mutate the index object through its old reference');
  assert.equal(updated.polluted, undefined, 'JSON prototype keys must not become inherited properties');
  assert(Object.hasOwn(updated, '__proto__'), 'Spread retains JSON data without invoking the prototype setter');
  assert.equal(Object.prototype.polluted, undefined);
  for (const [response, ok] of [[record, false], [{...record, source: 'other'}, true], [{...record, lang: 'zh'}, true], [{...record, product: {...record.product, bodySlots: {proseHtml: null, facts: []}}}, true]]) {
    const failed = harness({response, ok}); await failed.context.render('en-current', true);
    assert.equal(failed.context.shown, 0);
    assert.deepEqual(failed.navigations, []);
    assert.equal(failed.context.detail.hidden, false);
    assert(failed.context.body.innerHTML.includes('Retry') && !failed.context.body.innerHTML.includes('Old cached body'));
  }
  for (const event of ['popstate', 'keydown']) {
    const test = harness({pending: true});
    const run = test.context.render('en-current', true);
    test.events[event]({key: 'Escape'});
    assert.equal(test.calls[0].options.signal.aborted, true, 'Closing a product stops automatic retries');
    test.context.resolve(); await run;
    assert.equal(test.context.shown, 0, 'Back/Escape during loading must cancel the hidden reader request');
    assert.deepEqual(test.navigations, []);
    assert.equal(test.context.closePanel, undefined, 'Cancelling an unopened product must leave other internal navigation alone');
    assert.equal(test.context.products['en-current'].title, 'Index title', 'Cancelled response must not mutate the index');
  }
  const linked = harness();
  linked.context.linked = true;
  linked.context.detail.hidden = false;
  linked.events.keydown({key: "Escape"});
  assert.equal(linked.context.closePanel, "product");
  assert.equal(linked.context.detail.hidden, false);
  linked.context.closePanel = undefined;
  linked.events.popstate({});
  assert.equal(linked.context.closePanel, undefined);
  assert.equal(linked.context.detail.hidden, true);
  const race = harness({pending: true});
  const first = race.context.render('en-current', true), resolveFirst = race.context.resolve;
  const second = race.context.render('en-current', true), resolveSecond = race.context.resolve;
  assert.equal(race.calls[0].options.signal.aborted, true);
  assert.equal(race.calls[1].options.signal.aborted, false);
  resolveSecond(); await second; resolveFirst(); await first;
  assert.equal(race.context.shown, 1, 'Only the latest request may open the reader');
  console.log('PASS product own-key lookup and safe JSON merge, lazy WP reads, current status on reopening, intentional empty body, strict identity, failure/retry, Back/Escape cancellation and late-response ordering.');
})().catch(error => {console.error(error); process.exitCode = 1;});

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

assert(source.includes('\n        ${specs}\n        ${mediaRow}'));
const jumpStart = source.indexOf('  detail.addEventListener("click", (event) => {', source.indexOf('function initLuxProductDetails()'));
const jumpEnd = source.indexOf('    const productBack =', jumpStart);
for (const reduced of [false, true]) for (const target of ["#lux-product-information", "#lux-product-faq", "#lux-product-label"]) {
  let click, prevented=false, scroll, focused;
  const context={detail:{addEventListener:(type,fn)=>{click=fn;}},body:{querySelector:selector=>{assert.equal(selector,target);return {scrollIntoView:options=>{scroll=options;},focus:options=>{focused=options;}};}},matchMedia:()=>({matches:reduced})};
  vm.runInNewContext(source.slice(jumpStart,jumpEnd)+'  });',context);
  click({target:{closest:()=>({getAttribute:()=>target})},preventDefault(){prevented=true;}});
  assert(prevented && scroll.block==='start' && scroll.behavior===(reduced?'auto':'smooth') && focused.preventScroll, 'Summary jumps stay inside the current popup and respect reduced motion');
}

// Detail facts are independent of the later, authored product overview.
const pricing = source.slice(0, source.indexOf('window.luxResponsiveData'));
const copy = {
  'product-overview':'Current & overview','product-overview-short':'Summary',
  'product-label':'Current label','product-label-short':'Label',
  'product-faq':'Current FAQ','product-faq-short':'FAQ',
  'product-price-request':'Ask <us>', 'product-buy':'Current & buy', 'product-unavailable':'Sold out',
  'product-specifications':'Current specs'
};
const factsStart = source.indexOf('    const facts = product.bodySlots?.facts');
const factsEnd = source.indexOf('    const content = product.relatedContent;', factsStart);
const factsTemplate = source.slice(0, source.indexOf('window.luxResponsiveData')) +
  source.slice(factsStart, factsEnd) + '\nspecs;';
for (const lang of ['zh','en']) {
  const renderFacts = facts => vm.runInNewContext(factsTemplate, {
    product: {bodySlots: {facts}}, lang, window:{LUXUREAT_SHARED:{copy}}
  });
  assert.equal(renderFacts([]), '');
  const markup = renderFacts([
    {labelHtml: 'Source', valueHtml: '<a href="/reference/">Reference</a>'},
    {label: 'A & B', values: ['< 1', '2']}
  ]);
  assert.doesNotMatch(markup, /<table/);
  assert.match(markup, /<dl aria-label="[^"]+">/);
  assert(markup.includes('<dt>Source</dt>') && markup.includes('<dd><a href="/reference/">Reference</a></dd>'));
  assert(markup.includes('class="lux-product-nutrition"') && markup.includes('<dt>A &amp; B</dt>'));
  assert(markup.includes(lang === 'zh' ? '<dd>&lt; 1；2</dd>' : '<dd>&lt; 1; 2</dd>'));
}

const blockStart=source.indexOf('    const summaryBlock =');
const blockEnd=source.indexOf("    const template = document.createElement('template');",blockStart);
for (const summaryHtml of ['', '<section id="lux-product-information">Authored table</section>']) {
 const c={product:{bodySlots:{summaryHtml}}};vm.runInNewContext(source.slice(blockStart,blockEnd)+'\nglobalThis.block=summaryBlock;',c);
 assert.equal(Boolean(c.block),Boolean(summaryHtml));
 if(summaryHtml)assert.equal(c.block, '<section class="lux-product-summary-block">' + summaryHtml + '</section>');
}

const linkStart = source.indexOf('    const jump = (target, key)');
const linkEnd = source.indexOf('    const documentSuffix', linkStart);
for (const summaryHtml of ['', '<section id="lux-product-information"><figure id="lux-product-label"></figure></section>'])
for (const faqHtml of ['', '<section id="lux-product-faq">Current questions</section>']) {
  const context = {product:{bodySlots:{summaryHtml, faqHtml}}, window:{LUXUREAT_SHARED:{copy}}};
  vm.runInNewContext(pricing+source.slice(linkStart,linkEnd)+source.slice(blockStart,blockEnd)+'\nglobalThis.result=[summaryLink,summaryBlock];',context);
  const [links,block] = context.result;
  assert.equal(links.includes('Current &amp; overview'), !!summaryHtml);
  assert.equal(links.includes('#lux-product-faq'), !!faqHtml);
  assert(!block.includes('<hr'));
  if (faqHtml) {
    if (summaryHtml) assert.match(links, /#lux-product-information.*#lux-product-label.*#lux-product-faq/);
    assert(block.endsWith(faqHtml + '</section>'));
  }
}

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

// Both readers share selection rules. Fix the random draws for deterministic comparisons.
(async () => {
  for (const lang of ['zh', 'en']) {
    const current = lang + '-current';
    const items = Object.fromEntries(['current', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'same-series', 'another-match'].map(id =>
      [lang + '-' + id, {id, title: 'Sample <' + id + '>', catalogOnly: true, thumbnail:'/sample.webp',
        series: ['current', 'same-series', 'another-match'].includes(id) ? 'matching' : ''}]));
    items[(lang === 'zh' ? 'en' : 'zh') + '-other'] = {id:'other',title:'Wrong language'};
    items[lang + '-invalid'] = {id:'different',title:'Invalid product'};
    let calls = 0;
    let draw = 0;
    const context = {Math: Object.assign(Object.create(Math), {random: () => draw}), window:{LUXUREAT_SHARED:{catalogEndpoint:'/catalog/' + lang + '/'}},
      fetch:async (url, options) => {
        assert.equal(url, '/catalog/' + lang + '/products');
        assert.equal(options.cache, 'no-store');
        return {ok:++calls > 1, json:async()=>({products:items})};
      }};
    vm.runInNewContext(source.slice(0,source.indexOf('const luxQuoteDetails')) +
      source.slice(source.indexOf('let luxProductIndexRequest'), source.indexOf('function luxBindRecentNav')), context);
    await assert.rejects(context.luxLoadProductIndex(lang));
    const [products, again] = await Promise.all([context.luxLoadProductIndex(lang), context.luxLoadProductIndex(lang)]);
    assert.equal(products, again);
    assert.equal(calls, 2, 'Retry succeeds and concurrent readers share the same request');
    assert.equal(Object.keys(products).length, 14);
    context.window.LUXUREAT_SHARED.copy = copy;
    const render = standalone => context.luxProductRecommendations(products, current, products[current], lang,
      vm.runInNewContext('luxProductLabels("' + lang + '")', context), standalone);
    const page = render(true), modal = render(false);
    assert.equal(modal.replace(/ data-product-open="[^"]+"/g,''), page);
    assert(modal.includes('data-product-open="' + lang + '-same-series"'));
    assert.equal((page.match(/class="lux-product-recent-card"/g)||[]).length, 10);
    assert.equal((page.match(/class="lux-product-price is-inquiry"/g)||[]).length, 10);
    assert(page.includes('Ask &lt;us&gt;') && page.includes('Current &amp; buy'));
    context.window.LUXUREAT_SHARED.copy = {};
    assert.doesNotMatch(render(false), /data-buy-soon|lux-product-price/);
    context.window.LUXUREAT_SHARED.copy = copy;
    assert(page.includes('href="' + (lang === 'zh' ? '' : '/en') + '/product/same-series/"'));
    const ids = html => Array.from(html.matchAll(/class="lux-product-recent-media" href="(?:\/en)?\/product\/([^/]+)\/"/g), m => m[1]);
    const first = ids(page);
    assert.equal(new Set(first).size, 10);
    assert.deepEqual(first.slice(0, 2), ['another-match', 'same-series']);
    draw = 0.999;
    const next = ids(render(true));
    assert.deepEqual(next.slice(0, 2), ['same-series', 'another-match']);
    assert.notDeepEqual(first.slice(2).sort(), next.slice(2).sort());
    assert(!next.includes('current') && !next.includes('other') && !next.includes('different'));
    const target = products[current];
    const match = products[lang + '-same-series'];
    Object.assign(target, {series:'', category:'sample', brand:'group', typeKey:'sample-type'});
    Object.assign(match, {series:'', category:'sample', brand:'group', typeKey:'sample-type'});
    Object.assign(products[lang + '-one'], {category:'sample',brand:'other',typeKey:'other'});
    assert.equal(ids(render(false))[0], 'same-series');
    target.brand = match.brand = '';
    assert.equal(ids(render(true))[0], 'same-series');
    for (const item of Object.values(products)) Object.assign(item, {series:'large'});
    match.series = 'other';
    draw = 0;
    const full = ids(render(true));
    assert.equal(new Set(full).size, 10);
    assert(!full.includes('same-series') && !full.includes('current'));
    assert.deepEqual(ids(context.luxProductRecommendations({[current]:target,[lang + '-same-series']:match}, current,target,lang,{recent:'More',detail:'Details',add:'Buy'},true)), ['same-series']);
    assert(!page.includes('/current/') && !page.includes('<same-series>'));
    assert.equal(context.luxProductRecommendations({[current]:products[current]},current,products[current],lang,{},true),'');
  }
  console.log('PASS product recommendations, permalink links, language, identity, randomized series priority, inquiry styling and retry.');
})().catch(error=>{console.error(error);process.exitCode=1;});

// Exercise the same editorial references as the native product page, including
// intentional removals and independent downloadable documents.
{
  const documents = pricing + quoteCode + '\nconst labels = luxProductLabels(lang);\n' +
    source.slice(source.indexOf('    const documentSuffix'), source.indexOf('    const storyAndLinks =')) +
    '\nthis.result = {brochure, downloads, buyButton, stock, quoteUrl};';
  const labels = {...copy, 'product-spec-download':'Box sheet', 'product-catalogue-download':'New catalogue',
    'product-stock':'left', 'product-quote':'Ask now'};
  const display = (fields, copy = labels) => {
    const context = {window:{LUXUREAT_SHARED:{copy}},URL,location:new URL('https://example.test/items/'),product:fields,
      lang:'en', localized:(_,en)=>en};
    vm.runInNewContext(documents,context);
    return context.result;
  };
  const full = {brochure:'/manual.pdf',brochureLabel:'File <name>',brochureGuide:{label:'Guide & care',href:'/notes/'},
    cataloguePdf:'/list.pdf',specificationPdf:'/boxes.pdf',catalogueLabel:'A <name>'};
  const shown=display(full);
  assert.match(shown.brochure,/\/notes\/[\s\S]*Guide &amp; care[\s\S]*manual\.pdf[\s\S]*File &lt;name&gt;/);
  assert.match(shown.downloads,/boxes\.pdf[\s\S]*list\.pdf[\s\S]*A &lt;name&gt;/);
  assert.equal(display({...full,brochureGuide:null,brochureLabel:''}).brochure, '');
  assert(!display({...full,brochureGuide:{label:'Gone',href:'javascript:alert(1)'}}).brochure.includes('Gone'));
  assert(!display({...full,catalogueLabel:''}).downloads.includes('list.pdf'));
  assert(display({...full,catalogueLabel:''}).downloads.includes('boxes.pdf'));
  assert.match(display({...full,specificationPdf:''}).downloads, /list\.pdf.*New catalogue/);
  const priced = display({quoteUrl:'/inquiry/', stockQuantity:3});
  assert.match(priced.buyButton,/data-buy-soon>Current &amp; buy/);
  assert.equal(priced.stock,'3 left');
  assert.match(priced.quoteUrl,/inquiry\/#inquiry/);
  const empty = display({quoteUrl:'/inquiry/',specificationPdf:'/boxes.pdf'}, {});
  assert(!empty.downloads && !empty.quoteUrl && !empty.buyButton);
  const unavailable = display({quoteUrl:'/inquiry/',available:false});
  assert(!unavailable.quoteUrl && unavailable.buyButton.includes('disabled>Sold out'));
}
