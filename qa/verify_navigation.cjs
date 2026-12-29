const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('theme/assets/js/core.js', 'utf8');
const start = source.indexOf('  const pageItems = Array.from(');
const build = source.slice(start, source.indexOf('  const narrowMenu =', start));
function items(language, links) {
  const context = {URL, language, location: {href: 'https://example.test/'}, luxNav: {querySelectorAll: selector => {
    assert.equal(selector, ':scope > a');
    return links.map(([href, textContent, sections]) => ({href, textContent, dataset: sections === undefined ? {} : {luxNavSections: sections}}));
  }}};
  vm.runInNewContext(build + '\nresult = pageItems;', context);
  return JSON.parse(JSON.stringify(context.result));
}
const zh = items('zh', [['/', '首页'], ['/about-us/', '当前标题'], ['/our-vision/', '新页面'], ['/product/', '我们的产品']]);
assert.deepEqual(zh.map(x => x.slice(0, 2)), [['index.html', '首页'], ['about-us.html', '当前标题'], ['our-vision.html', '新页面'], ['product.html', '我们的产品']]);
assert(zh.every(item=>item[2].length === 0), 'Never recreate missing section labels from JS');
assert.equal(zh[1][3].href, '/about-us/', 'Keep the actual native anchor and destination');
assert.deepEqual(zh[2][2], []);
assert.equal(items('zh', [['/', '首页']]).length, 1, 'Do not restore links withheld by the server');
assert.deepEqual(items('en', [['/en/', 'Home'], ['/en/our-vision/', 'Current title']]).map(x => x.slice(0, 2)), [['index.html', 'Home'], ['our-vision.html', 'Current title']]);
assert.equal(items('en', [['../en/product.html', 'Products']])[0][0], 'product.html');
console.log('PASS native navigation titles, order, visibility, new pages and existing submenus.');

const nativeSections = [["Current section", "alpha"], ["Another section", "beta"]];
assert.deepEqual(items('zh', [['/our-vision/', 'Native page', JSON.stringify(nativeSections)]])[0][2], nativeSections);
assert.deepEqual(items('en', [['/en/our-vision/', 'Native page', JSON.stringify(nativeSections)]])[0][2], nativeSections);
for (const value of ['[]', '{}', 'invalid', '[["Bad", "javascript:alert(1)"], ["", "alpha"], ["Missing"], ["External", "//other.test/"], ["Bad", "/../invalid/"]]']) {
  assert.deepEqual(items('zh', [['/about-us/', 'Page', value]])[0][2], [], 'Invalid or cleared native sections never restore old submenu links');
}
console.log('PASS native submenu labels, anchor validation and intentionally empty navigation.');

const footerBlock=source.slice(source.indexOf('  const footerNav ='),source.indexOf('  if (pageItems.some(([href])'));
const footerLink=href=>({href,textContent:'Current title',attributes:{'aria-current':'page'},setAttribute(name,value){this.attributes[name]=value;},removeAttribute(name){delete this.attributes[name];}});
const footerLinks=[footerLink('/product/'),footerLink('/new/')];
vm.runInNewContext(footerBlock,{URL,location:new URL('https://example.test/new/'),document:{querySelector:()=>({querySelectorAll:()=>footerLinks})}});
assert.equal(footerLinks[0].textContent,'Current title');assert.equal(footerLinks[0].attributes['aria-current'],undefined);
assert.equal(footerLinks[1].attributes['aria-current'],'page');
const detailFooter=[footerLink('/product/')];
vm.runInNewContext(footerBlock,{URL,location:new URL('https://example.test/product/current/'),document:{querySelector:()=>({querySelectorAll:()=>detailFooter})}});
assert.equal(detailFooter[0].attributes['aria-current'],'page','Keep the parent product highlight on product detail pages');
console.log('PASS footer preserves its native extra destination, current titles and product highlight.');

for (const language of ['zh','en']) {
  const base = language === 'zh' ? '/' : '/en/';
  const sections = [['All',base+'product/'], ['Current',base+'sample/']];
  const productSections = items(language, [[base+'product/', 'Products', JSON.stringify(sections)]])[0][2];
  assert.deepEqual(productSections, sections, 'Use only categories returned by WordPress for this language');
  assert(productSections.every(([,url]) => !url.includes('product-catalogue')));
}
const categoryLinks = [
  ['/product/#product-catalogue',true], ['/pasta/#product-catalogue',false],
  ['#product-catalogue',false], ['https://other.test/pasta/#product-catalogue',false]
].map(([href,filter]) => Object.assign(new URL(href,'https://example.test/product/'), {hasAttribute: () => filter}));
vm.runInNewContext(source.slice(source.indexOf('  const categoryPaths ='),source.indexOf('  const currentPage = collections.')),{
  window: {LUXUREAT_CATEGORY_PATHS: {pasta:'/pasta/'}}, location: new URL('https://example.test/product/'),
  document: {querySelectorAll: () => categoryLinks}
});
assert.deepEqual(categoryLinks.map(link => link.hash), ['', '', '#product-catalogue', '#product-catalogue']);
console.log('PASS category menus open from the top, retaining explicit local fragments and external links.');

// One instance of the menu can span several catalogue routes and fragment jumps.
const currentNav = source.slice(source.indexOf('  const navPath ='), source.indexOf('  syncCurrentNav();'));
for (const base of ['/', '/en/']) {
  const anchor = (path) => Object.assign(new URL(base + path, 'https://example.test/'), {
    classList: {toggle(name, active) { this[name] = active; }},
    setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; }
  });
  const children = ['new/', 'product/', 'caviar/'].map(anchor);
  const links = ['', 'product', 'recipe', 'blog', 'brand', 'gallery'].map(slug => {
    const link = anchor(slug ? slug + '/' : '');
    const submenu = slug === 'product' ? children : slug === 'brand' ? [anchor('brand/#map')] : [];
    link.parentElement = {querySelectorAll: () => submenu};
    return [(slug || 'index') + '.html', slug, [], link];
  });
  const context = {location: anchor(''), pageItems: links, collections: [base + 'additional/']};
  vm.runInNewContext(currentNav + '\nthis.sync = syncCurrentNav;', context);
  for (const [path, name, child] of [
    ['', 'index'], ['new/', 'product', 'new/'], ['product/', 'product', 'product/'],
    ['caviar?sort=asc', 'product', 'caviar/'], ['additional/', 'product'], ['product/new/', 'product'],
    ['blog/tartare/', 'blog'], ['recipe/gallery/', 'recipe'], ['news/recipe/', 'brand'],
    ['brand/#map', 'brand', 'brand/#map'], ['gallery.html', 'gallery'], ['blogger/', null]
  ]) {
    context.location = anchor(path);
    context.sync();
    const active = links.filter(item => item[3].classList.active);
    assert.deepEqual(active.map(item => item[0]), name ? [name + '.html'] : [], path);
    const marked = links.flatMap(item => item[3].parentElement.querySelectorAll()).filter(link => link['aria-current']);
    assert.deepEqual(marked.map(link => link.href), child ? [anchor(child).href] : [], path);
    if (path === 'product/new/') assert.equal(active[0][3]['aria-current'], 'location');
    if (path === 'product/') assert.equal(active[0][3]['aria-current'], 'page');
  }
}
console.log('PASS drawer current page, parent sections, category switches and localized paths.');

// Keep the header transparent through the photograph, excluding the white
// introduction below it. Recalculate the crossing point on breakpoint changes.
{
  const headerBlock = source.slice(source.indexOf('const luxHeader ='), source.indexOf('if (luxNav && luxMenu)'));
  let bottom = 520, reads = 0, opaqueHeader, observeSize, observeFrame, margin, disconnected = 0;
  const header = {offsetHeight: 72, classList: {toggle(name, flag) {
    if (name === 'is-scrolled') opaqueHeader = flag;
  }}};
  const frame = {getBoundingClientRect: () => { reads++; return {bottom}; }};
  const listeners = {};
  const context = {
    document: {querySelector: s => s === '.lux-header' ? header : s === '.lux-home-page .lux-home-hero > .absolute' ? frame : null},
    window: {addEventListener: (key, fn) => {listeners[key] = fn;}, scrollY: 280, IntersectionObserver: true, ResizeObserver: true},
    ResizeObserver: class {
      constructor(fn) {observeSize = fn;}
      observe(target) {assert.equal(target, header); observeSize();}
    },
    IntersectionObserver: class {
      constructor(fn, opts) {observeFrame = fn; margin = opts.rootMargin;}
      observe(target) {assert.equal(target, frame);}
      disconnect() {disconnected++;}
    }
  };
  vm.runInNewContext(headerBlock, context);
  listeners.pageshow({persisted:false});
  assert.equal(reads, 0, 'Initial navigation waits for the observer instead of forcing layout');
  observeFrame([{isIntersecting:true}]);
  assert.equal(opaqueHeader, false);
  assert.equal(listeners.scroll, undefined, 'No scroll handler on browsers with IntersectionObserver');
  assert.equal(margin, '-72px 0px 0px');
  observeFrame([{isIntersecting:false}]);
  assert.equal(opaqueHeader, true);
  observeFrame([{isIntersecting:true}]);
  assert.equal(opaqueHeader, false);
  header.offsetHeight = 56;
  observeSize();
  assert.equal(disconnected, 1);
  assert.equal(margin, '-56px 0px 0px');
  bottom = 40;
  listeners.pageshow({persisted:true});
  assert.equal(opaqueHeader, true, 'History restoration uses the current media bounds');
  delete context.window.IntersectionObserver;
  vm.runInNewContext(headerBlock, {...context});
  bottom = 250;
  listeners.scroll();
  assert.equal(opaqueHeader, false);
}
