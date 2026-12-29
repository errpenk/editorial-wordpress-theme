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

// On a short screen a selection near the end should reopen in the list,
// without moving the drawer header, action row or underlying catalogue.
{
  const options = {scrollHeight: 420, clientHeight: 160, scrollTop: 0};
  const current = {offsetTop: 272, offsetHeight: 44, closest: s => s === '.lux-filter-options' && options};
  const filterPanel = {scrollTop: 20};
  const filterTitle = {focus(options) { assert.equal(options.preventScroll, true); }};
  const drawer = {
    inert: true, open: false, querySelector: () => current,
    showModal() { this.open = true; }, close() { this.open = false; }
  };
  const filterToggle = {
    addEventListener(type, cb) { this[type] = cb; }, setAttribute(key, value) { this[key] = value; }
  };
  vm.runInNewContext(source.slice(source.indexOf('  const setFiltersOpen ='),
    source.indexOf('  if (filterPanel && filterToggle && drawer.showModal)')),
    {filterPanel, filterTitle, filterToggle, drawer});
  filterToggle.click();
  assert.equal(drawer.inert, false);
  assert.equal(filterPanel.scrollTop, 0);
  assert.equal(options.scrollTop, 214);
  drawer.close(); // Escape can restore focus before the asynchronous close event.
  filterToggle.click();
  assert.equal(drawer.open, true);
  filterToggle.click();
  assert.equal(filterToggle['aria-expanded'], 'false');
}

// Exercise the real control and pager setup together. Count DOM writes rather
// than timing the VM so the workload is reproducible on different machines.
const core = fs.readFileSync('theme/assets/js/core.js', 'utf8');
const pager = core.slice(core.indexOf('function luxPageWindow('), core.indexOf('function initLuxRecipePagination('));
const controlsCode = source.slice(source.indexOf('function initLuxCaviarControls('), source.indexOf('\nrenderLuxProductCatalog();'));
function catalogue(query = '') {
  const writes = {draws:0, moves:0, hidden:0};
  const element = (dataset = {}) => ({
    dataset, classList:{contains:()=>false, add(){}, toggle(){}}, setAttribute(){},
    addEventListener(type, cb) { this[type] = cb; }, insertAdjacentElement(){},
    querySelector:()=>null, insertAdjacentHTML(){}
  });
  const filters = ['all','odd','empty'].map(caviarFilter => element({caviarFilter, caviarFilterGroup:'category'}));
  const sorts = ['recommended','price-asc','price-desc'].map(caviarSortOption => element({caviarSortOption}));
  const search = Object.assign(element(), {dispatchEvent(event) { this[event.type](); }});
  const controls = {...element(), querySelectorAll: s => s === '[data-caviar-sort-option]' ? sorts : [],
    querySelector: s => s === '[data-caviar-search]' ? search : null};
  const buildCards = length => Array.from({length}, (_, i) => ({
    ...element({recommendation:i+1, price:Math.floor(i/2), species:i%2 ? 'even' : 'odd', brand:i<6 ? 'Example' : 'Test'}),
    get nextElementSibling() { return cards[cards.indexOf(this)+1] || null; },
    get hidden() { return !!this.off; }, set hidden(value) { writes.hidden++; this.off = value; }
  }));
  const cards = buildCards(72);
  const grid = {...element(), children:cards, querySelectorAll:()=>cards, closest:element, scrollIntoView(){},
    get firstElementChild() { return cards[0]; },
    insertBefore(item, ref) {
      writes.moves++;
      cards.splice(cards.indexOf(item),1);
      cards.splice(ref ? cards.indexOf(ref) : cards.length,0,item);
    },
    appendChild(item) { this.insertBefore(item, null); }
  };
  const nav = {...element(), set innerHTML(html) { writes.draws++; },
    lastElementChild:{lastElementChild:element()}};
  const document = {documentElement:{lang:'en'}, addEventListener(){},
    createElement: tag => tag === 'nav' ? nav : element(),
    querySelector: s => ({'[data-caviar-grid]':grid, '[data-lux-caviar-controls]':controls})[s],
    querySelectorAll: s => s === '[data-caviar-filter]' ? filters : []};
  let switchCategory;
  const context = {document, location:{search:query}, URLSearchParams, Event, window:{addEventListener(){}},
    luxQuoteHref:()=>'', matchMedia:()=>({matches:false}),
    luxCatalogueNavigation(controls, pageNav, links, lang, render) { switchCategory = render; },
    renderLuxProductCatalog() { cards.splice(0,cards.length,...buildCards(15)); }};
  vm.runInNewContext(pager + controlsCode + '\ninitLuxCaviarControls();', context);
  return {writes, filters, sorts, switchCategory, visible:()=>cards.filter(item=>!item.hidden).map(item=>item.dataset.recommendation),
    next:()=>nav.click({target:{closest:()=>({dataset:{page:'next'}})}}),
    resize:value=>nav.change({target:{matches:s=>s==='[data-size]',value}})};
}
const listing = catalogue();
const range = (n, start=1) => Array.from({length:n}, (_,i)=>i+start);
assert.deepEqual(listing.visible(),range(20));
assert.deepEqual(listing.writes,{draws:1,moves:0,hidden:52});
console.log('PASS 72-card initial catalogue writes', listing.writes);
listing.next();
assert.deepEqual(listing.visible(),range(20,21));
assert.equal(listing.writes.hidden,92,'Page two changes visibility only on the two affected pages');
listing.resize(10);
assert.deepEqual(listing.visible(),range(10));
listing.filters[1].click();
assert.deepEqual(listing.visible(),range(10).map(i=>2*i-1));
listing.sorts[2].click();
assert.deepEqual(listing.visible(),range(10).map(i=>73-2*i),'Price sort keeps the filter and page size');
const {moves,hidden} = listing.writes;
listing.sorts[2].click();
assert.equal(listing.writes.moves,moves);
assert.equal(listing.writes.hidden,hidden);
listing.filters[2].click();
assert.deepEqual(listing.visible(),[]);
listing.filters[0].click();
assert.deepEqual(listing.visible().slice(0,4),[71,72,69,70],'Price ties retain recommendation order');
listing.sorts[0].click();
assert.deepEqual(listing.visible(),range(10));
listing.sorts[2].click();
listing.filters[1].click();
listing.next();
const beforeSwitch = listing.writes.draws;
listing.switchCategory();
assert.equal(listing.writes.draws,beforeSwitch+1);
assert.deepEqual(listing.visible(),[15,13,14,11,12,9,10,7,8,5],'New cards inherit sort and size, reset page and clear old category');
const deepLink = catalogue('?brand=example&category=odd');
assert.deepEqual(deepLink.visible(),[1,3,5]);
assert.deepEqual(deepLink.writes,{draws:1,moves:0,hidden:69});
console.log('PASS initial URL filters, pagination, empty results, price ties and restoring recommendation order.');

// Each fetched category owns its WordPress links. Move the original node
// with the lead and respect an editor removing the switch or the summary.
const extractPage = vm.runInNewContext(source.slice(source.indexOf('function luxCataloguePage('),
  source.indexOf('function luxCatalogueSwitch(')) + 'luxCataloguePage');
for (const withLinks of [true, false]) for (const withCopy of [true, false]) {
  const title = {}, copy = {}, tabs = {href: '/section/'}, promo = {}, lead = [];
  const content = {h1:title, '.lux-hero-support':withCopy && copy, '.lux-catalogue-switch':withLinks && tabs};
  const block = {querySelector:s => content[s] || null, classList:{add(){}}};
  const nodes = {
    '.lux-products-main > .lux-dark-photo-block':block,
    'a[data-product-category][aria-current="page"]':{dataset:{productCategory:'all'}},
    '[data-caviar-grid]':{}, '.lux-products-main > .lux-promo-banner':promo,
    '.lux-products-main > .lux-catalogue-trail':withLinks ? {label:'Category'} : null
  };
  const page = extractPage({
    querySelector:s => nodes[s] || null, querySelectorAll:() => [],
    createElement:() => ({append:node => lead.push(node)})
  });
  assert.deepEqual(lead, [title, withCopy && copy, withLinks && tabs].filter(Boolean));
  if (withLinks) assert.equal(lead.at(-1), tabs);
  assert.equal(page.promo, promo);
  assert.equal(page.trail, nodes['.lux-products-main > .lux-catalogue-trail']);
}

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
  const trails = new Set();
  const page = category => ({
    category, title:category, lead:element(),
    block: {...element(), parentElement:{append:node => trails.add(node.name)}},
    trail: category === 'all' ? null : {name:category, remove:() => trails.delete(category)}
  });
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
  assert.deepEqual([...trails], ['caviar'], 'Only the current collection owns the bottom trail');
  assert.equal(top,215);
  await click(second);
  assert.equal(visits.length,1, 'The active tab is a no-op');
  location.href = 'https://example.test/product/';
  events.popstate();
  assert.deepEqual(rendered, ['caviar','all']);
  assert.equal(trails.size, 0, 'Returning to the overview clears the previous trail');
  assert.deepEqual(scrolls, [18,18], 'Compensate only for the change in height above the strip');
  const error = click(first);
  waiting.get(first.href)(false); await error;
  assert(nav.failed);
  assert.deepEqual(visits,[second.href], 'A failed switch keeps the current category visible');
  console.log('PASS category prefetch, fixed strip position, latest click, history, modified links and failed requests.');
})().catch(error => { console.error(error); process.exitCode = 1; });
