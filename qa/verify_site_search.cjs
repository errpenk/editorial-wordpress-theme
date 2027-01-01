const {readScript} = require('../scripts/js-sources.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('theme/assets/js/search.js', 'utf8');
const openSearchSource = source.slice(source.indexOf('  const openSearch = saved =>'), source.indexOf('  trigger.addEventListener("click", () => openSearch())'));
for (const touch of [true, false]) {
  const dialog = {
    showModal() { this.open = true; },
    focus(options) { this.focused = this.open && options.preventScroll; },
  };
  const input = {}, close = {};
  const ui = {
    dialog, input, close, selected: '', returning: null, viewport: null,
    matchMedia: () => ({matches: touch}), fitSearch() {}, load() {},
  };
  vm.runInNewContext(openSearchSource + '\nopenSearch();', ui);
  assert.equal(input.autofocus, !touch);
  assert.equal(!!dialog.focused, touch);
  assert.ok(!close.autofocus);
}
const api = {};
vm.runInNewContext(source.slice(0, source.indexOf('(() => {')) + '\nthis.matches = luxSearchMatches; this.preview = luxSearchExcerpt; this.popular = luxPopularSearches;', api);
const record = (type, title, sortDate, text = '') => ({type, title, sortDate, searchText: title + ' ' + text});
const records = [
  record('blog', 'sample guide', '2025'),
  record('recipe', 'other', '', 'sample method'),
  record('product', 'other product', '', 'sample size'),
  record('product', 'sample product', ''),
  record('news', 'sample launch', '2026'),
  record('product', 'unrelated', ''),
];
assert.deepEqual(Array.from(api.matches(records, ['sample'])).map(item => item.title),
  ['sample product', 'sample launch', 'sample guide', 'other product', 'other']);
assert.deepEqual(Array.from(api.matches(records, ['sample', 'method'])).map(item => item.type), ['recipe']);
assert.equal(api.preview('一段完整的介绍。' + '更多资料'.repeat(30), true), '一段完整的介绍。');
assert.equal(api.preview('An introduction. ' + 'An extended description '.repeat(12), false), 'An introduction.');
assert.equal(api.preview('  One  short summary.  ', false), 'One short summary.');
assert.equal(api.preview('', true), '');
console.log('PASS matching titles before body mentions, full-text matches, title priority, date ties and sentence previews.');

const core = readScript('core');
vm.runInNewContext(core.slice(core.indexOf('function luxPageWindow('), core.indexOf('function luxCreatePagination(')), api);
for (const pages of [1, 2, 6, 9, 15, 25, 50]) {
  for (let slots = 5; slots <= 20; slots++) {
    for (let page = 1; page <= pages; page++) {
      const shown = api.luxPageWindow(page, pages, slots);
      assert.equal(shown.length, Math.min(slots, pages));
      assert.equal(shown[0], 1);
      assert.equal(shown.at(-1), pages);
      assert.ok(shown.includes(page));
      for (let i = 1; i < shown.length; i++) {
        if (shown[i] === null) assert.ok(shown[i + 1] > shown[i - 1] + 2);
        else if (shown[i - 1] !== null) assert.equal(shown[i], shown[i - 1] + 1);
      }
    }
  }
}
assert.equal(api.luxPageWindow(1, 25, 16).filter(Boolean).length, 15);
assert.deepEqual(Array.from(api.luxPageWindow(1, 48, api.luxPageSlots(720))), [1,2,3,4,5,null,48]);
assert.deepEqual(Array.from(api.luxPageWindow(24, 48, api.luxPageSlots(720))), [1,null,23,24,25,null,48]);
assert.deepEqual(Array.from(api.luxPageWindow(48, 48, api.luxPageSlots(720))), [1,null,44,45,46,47,48]);
assert.deepEqual(Array.from(api.luxPageWindow(24, 48, api.luxPageSlots(320))), [1,null,24,null,48]);
for (let pages = 6; pages <= 48; pages++) {
  for (let page = 1; page <= pages; page++) {
    const wide = api.luxPageWindow(page, pages, 7);
    for (const width of [320, 640]) {
      const shown = api.luxPageWindow(page, pages, api.luxPageSlots(width));
      const reachable = [];
      shown.forEach((value, i) => {
        if (value !== null) {
          assert(wide.includes(value), 'Compact archives must reuse existing WordPress links');
          reachable.push(value);
        } else {
          const jump = api.luxPageJump(shown[i-1]+1, shown[i+1]-1, false);
          assert.match(jump, /select data-jump aria-label="Go to page /);
          reachable.push(...Array.from(jump.matchAll(/<option>(\d+)<\/option>/g), m => Number(m[1])));
        }
      });
      assert.deepEqual(reachable, Array.from({length: pages}, (_, j) => j+1));
    }
  }
}
console.log('PASS responsive page ranges at the start, middle and end of search results.');

const items = [
  {...record('product', 'Test sauce 250 g', '', 'test oil'), sku: 'A-250', unit: '250 g'},
  {...record('product', 'Test oil 50 g', '', '250 g'), sku: 'A-50', unit: '50 g', alias: 'Olio di prova'},
  record('recipe', 'Test sauce', '2020'),
  record('blog', 'Storing test oil', '2024'),
  record('recipe', 'Café', '2023'),
  {...record('page', 'Business', ''), href: '/en/cooperation/'},
];
const firstMatch = q => api.matches(items, q.split(' '))[0];
assert.equal(firstMatch('Test sauce'), items[2]);
assert.equal(firstMatch('Ａ-２５０'), items[0]);
assert.equal(firstMatch('test oil 50克'), items[1]);
assert.equal(firstMatch('test oil 50g'), items[1]);
assert.equal(firstMatch('test 50ml'), undefined);
assert.equal(firstMatch('test oil storage'), items[3]);
assert.equal(firstMatch('olio di prova'), items[1]);
assert.equal(firstMatch('cafe'), items[4]);
assert.equal(firstMatch('报价'), items[5]);
assert.equal(firstMatch('quote a-50'), items[1]);

const tins = [
  {...record('product', 'Tasting tin', '', 'Pack sizes 30 g, 50 g, 100 g, 1000 g. Try another 250 g tin.'), unit:'Tin'},
  {...record('product', '小罐', '', '包装规格 常规罐 50、100 克。250 克为其他产品。'), unit:'罐装'},
  {...record('product', 'Wholesale tin', '', 'Pack sizes 500 g, 1000 g'), unit:'Tin'},
  {...record('product', 'Tin oil', '', 'Serve with 30 g of salt'), unit:'100 ml'},
];
const bySize = query => Array.from(api.matches(tins, query.split(' ')), item=>item.title);
for (const query of ['0.5 kg','0,5 kg','500 g','500克','0.5 千克','500 grams']) {
  assert.deepEqual(bySize(query), ['Wholesale tin']);
}
assert.deepEqual(bySize('100 g'), ['Tasting tin', '小罐']);
assert.deepEqual(bySize('小罐 50克'), ['小罐']);
assert.deepEqual(bySize('250 克'), []);
assert.deepEqual(bySize('100 ml'), ['Tin oil']);
assert.deepEqual(bySize('1公斤'), ['Tasting tin', 'Wholesale tin']);
assert.deepEqual(bySize('30 g'), ['Tasting tin']);
const packVariants = [
  {...record('product', 'Oil', '', 'Serve with 15 g'), unit:'Tin', formatLabels:['Small · 30 毫升', 'Large · 0.5 kg']},
  record('product', '果汁', '', '包装规格：30、50、100 毫升。另配 10 克盐。'),
  record('product', 'Juice', '', 'Pack sizes: 30, 50 and 100 ml. Serve 35 g.'),
  record('product', 'Family', '', 'Pack sizes: 1, 2 and 3 kg.'),
  record('product', 'Bulk', '', 'Pack sizes: 150 grams, 0,75 kilograms.'),
];
const variantNames = query => Array.from(api.matches(packVariants, query.split(' ')), item=>item.title).sort();
assert.deepEqual(variantNames('30 ml'), ['Juice','Oil','果汁']);
assert.deepEqual(variantNames('50毫升'), ['Juice','果汁']);
assert.deepEqual(variantNames('500 克'), ['Oil']);
assert.deepEqual(variantNames('2kg'), ['Family']);
assert.deepEqual(variantNames('150 g'), ['Bulk']);
assert.deepEqual(variantNames('750 g'), ['Bulk']);
for (const query of ['10g', '15g', '30g', '35g', '50g']) assert.deepEqual(variantNames(query), []);
console.log('PASS bilingual pack sizes, precise units and kilogram equivalents.');

const products = Array.from({length: 24}, (_, i) => ({
  type: 'product', category: i < 12 ? 'caviar' : 'fruit', href: '/test/' + i,
  title: (i < 12 ? 'Roe ' : 'Fruit ') + i + ' · 100 g',
}));
const pool = products.concat(
  products.map(item => ({...item, title:item.title.replace('100 g', '50 g')})),
  {...products[0], type: 'page', title: 'Editorial'},
  {...products[0], href: '', title: 'Missing link'},
  {...products[0], category: 'packaging', title: 'Caviar packaging'},
);
for (let round = 0; round < 12; round++) {
  const terms = api.popular(pool);
  assert.equal(terms.length, 10);
  assert.equal(new Set(terms).size, 10);
  assert.equal(terms.filter(t => t.startsWith('Roe ')).length, 6);
  assert.equal(terms.filter(t => t.startsWith('Fruit ')).length, 4);
  for (const term of terms) {
    assert(!term.includes('·'));
    assert(api.matches(pool, term.split(' ')).some(item => item.title.startsWith(term + ' ·')));
  }
}
assert.equal(api.popular([]).length, 0);
assert.equal(api.popular(products.slice(0, 3)).length, 3);
const related = [
  {...products[0], title: 'Black sample · 10 g'},
  {...products[1], title: 'Sample (Demo)', brand: 'Demo'},
];
assert.deepEqual(Array.from(api.popular(related)).sort(), ['Black sample', 'Sample']);
assert.equal(api.matches(related, ['Sample'])[0], related[1]);
const variants = [
  {...products[0], title: 'Sample Oscetra'},
  {...products[1], title: 'Sample Oscietra (Demo)', brand: 'Demo'},
];
for (const variant of variants) {
  const [name] = api.popular([variant]);
  assert.equal(api.matches(variants, name.split(' '))[0], variant, 'Selected spelling comes before alternate spellings');
}
console.log('PASS popular searches use six caviar and four other distinct, searchable product names.');
