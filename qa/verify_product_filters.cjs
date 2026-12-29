const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('theme/assets/js/products.js', 'utf8');
const filterStart = source.indexOf('  const applyFilter = () => {');
const clickStart = source.indexOf('  filterButtons.forEach((button) => {');
const block = source.slice(filterStart, source.indexOf('  const applyView =', filterStart)) +
  source.slice(clickStart, source.indexOf('  search?.addEventListener', clickStart));

for (const mobile of [false, true]) for (const reduced of [false, true]) {
  const events = {}, scrolls = [], closed = [], frames = [];
  const buttons = ['all', 'category-a', 'category-b', 'empty'].map(value => ({
    dataset: {caviarFilter: value, caviarFilterGroup: 'category'},
    classList: {toggle() {}},
    setAttribute(name, state) { this[name] = state; },
    addEventListener(type, fn) { events[value] = fn; }
  }));
  const activeFilters = {category: new Set(), type: new Set()};
  const children = ['category-a', 'category-a', 'category-b'].map(species => ({dataset: {species}}));
  const scrollIntoView = options => scrolls.push(options);
  let page;
  const context = {
    filterButtons: buttons, activeFilters, activeButtonClasses: [], inactiveButtonClasses: [],
    mobileFilters: {matches: mobile}, matchingItems: children, searchTerm: '', count: {},
    grid: {children, dataset: {}, style: {}, scrollIntoView}, empty: {hidden: true, scrollIntoView},
    pagination: {reset() { page = 1; }}, setFiltersOpen: open => closed.push(open),
    requestAnimationFrame: fn => frames.push(fn), matchMedia: () => ({matches: reduced})
  };
  vm.runInNewContext(block, context);
  for (const [key, count] of [['category-a', 2], ['category-b', 1], ['category-b', 1], ['empty', 0], ['all', 3]]) {
    page = 3;
    events[key]();
    while (frames.length) frames.shift()();
    assert.equal(page, 1, 'Filtering still resets pagination');
    assert.equal(context.grid.dataset.visibleCount, String(count));
    assert.equal(context.empty.hidden, count !== 0);
    assert.deepEqual([...activeFilters.category], key === 'all' ? [] : [key]);
    assert.deepEqual(buttons.filter(button => button['aria-pressed'] === 'true').map(button => button.dataset.caviarFilter), [key]);
    assert.equal(scrolls.length, 0, 'Category selection must not scroll to the grid or empty message');
  }
  assert.deepEqual(closed, mobile ? Array(5).fill(false) : [], 'Only a mobile filter overlay closes');
}
console.log('PASS category replacement, All, repeated clicks, empty results and desktop/mobile filters preserve scroll position.');

// Keep the strip mounted, including during slow and out-of-order responses.
const switchCode = source.slice(source.indexOf('function luxCatalogueSwitch('), source.indexOf('function luxCatalogueNavigation('));
(async () => {
  const events = {}, warmed = [], visits = [], rendered = [], scrolls = [];
  const location = new URL('https://example.test/product/');
  const element = () => ({
    style: {}, remove() {}, replaceWith() {}, querySelector: () => null,
    setAttribute(k,v) { this[k] = v; }, removeAttribute(k) { delete this[k]; },
    addEventListener(type, cb) { this[type] = cb; }
  });
  const links = ['truffle','caviar'].map(category => Object.assign(element(), {
    href: location.origin + '/' + category + '/', origin: location.origin, dataset: {cataloguePick:category}
  }));
  const page = category => ({category, title:category, lead:element(), block:element()});
  const waiting = new Map();
  let top = 215;
  const nav = Object.assign(element(), {
    querySelectorAll: () => links, getBoundingClientRect: () => ({top}), append: () => { nav.failed = true; }
  });
  const context = {
    location, nav, initial:page('all'), render: () => { rendered.push(context.document.title); top += 18; },
    document: {documentElement:{lang:'zh'}, createElement:element, querySelectorAll:()=>[], querySelector:()=>null},
    luxPrefetchContent: url => warmed.push(url), luxCataloguePage: page,
    DOMParser: class { parseFromString(text) { return text; } },
    history: {pushState(_, __, url) { visits.push(url); location.href = url; }},
    window: {
      scrollY: 400, scrollBy: (delta) => { scrolls.push(delta.top); top -= delta.top; },
      addEventListener: (type,cb) => { events[type] = cb; },
      luxFetchContent: url => new Promise(resolve => waiting.set(url, ok => resolve({ok,url,text: () => new URL(url).pathname.split('/')[1]})))
    }
  };
  vm.runInNewContext(switchCode + 'luxCatalogueSwitch(nav, [], initial, render);', context);
  const click = (link, extra={}) => link.click({currentTarget:link, button:0, preventDefault() {}, ...extra});
  const [first, second] = links;
  first.pointerenter();
  assert.deepEqual(warmed,[first.href]);
  await click(first, {ctrlKey:true});
  await click(first, {defaultPrevented:true});
  assert.equal(waiting.size, 0);
  const slow = click(first);
  const fast = click(second);
  assert.equal(visits.length, 0, 'No navigation while waiting');
  waiting.get(second.href)(true); await fast;
  waiting.get(first.href)(true); await slow;
  assert.deepEqual(visits,[second.href]);
  assert.equal(second['aria-current'], 'page');
  assert.equal(top,215);
  await click(second);
  assert.equal(visits.length,1, 'The active tab is a no-op');
  location.href = 'https://example.test/product/';
  events.popstate();
  assert.deepEqual(rendered, ['caviar','all']);
  assert.deepEqual(scrolls, [18,18], 'Compensate only for the change in height above the strip');
  const error = click(first);
  waiting.get(first.href)(false); await error;
  assert(nav.failed);
  assert.deepEqual(visits,[second.href], 'A failed switch keeps the current category visible');
  console.log('PASS category prefetch, fixed strip position, latest click, history, modified links and failed requests.');
})().catch(error => { console.error(error); process.exitCode = 1; });
