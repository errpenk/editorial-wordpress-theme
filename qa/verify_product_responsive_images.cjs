const {readScript} = require('../scripts/js-sources.cjs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const source=readScript('products');
const grid={innerHTML:''};
const catalog={products:{'en-fixture':{id:'fixture',url:'/en/product/edited/',cardDesc:'Edited summary',priceText:'$12.75 / 100 g',title:'Current product',desc:'Summary',unit:'100 g',category:'truffle',thumbnail:'https://example.test/phone.webp',imageSrcset:'https://example.test/phone.webp 300w, https://example.test/full.webp 1200w'}}};
vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
  URL,Event,window:{LUXUREAT_SHARED:{copy:{'product-buy':'Current <buy>'}},LUXUREAT_PRODUCT_DATA:catalog,luxImageSource:src=>src,dispatchEvent:event=>assert.equal(event.type,'lux:product-rendered')},location:new URL('https://example.test/en/product/'),document:{documentElement:{lang:'en'},querySelector:selector=>selector === '[data-caviar-grid]' ? grid : null}
});
assert(grid.innerHTML.includes('srcset="https://example.test/phone.webp 300w, https://example.test/full.webp 1200w"'));
assert(grid.innerHTML.includes('$12.75 / 100 g') && grid.innerHTML.includes('Edited summary'));
assert(grid.innerHTML.includes('data-buy-soon') && grid.innerHTML.includes('Current &lt;buy&gt;'));
assert(grid.innerHTML.includes('sizes="auto,'));assert(grid.innerHTML.includes('data-product-open="en-fixture"'));
console.log('PASS product catalog candidates are present at insertion, retaining current product fields and detail controls.');

const preloadMedia='(min-width: 1024px)', preloadSizes='(max-width: 767px) 70vw, (max-width: 1023px) 46.667vw, 35vw';
const hinted={...catalog.products['en-fixture'],preloadMedia,preloadSizes};
for (const matches of [true,false]) {
  vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
    URL,Event,window:{LUXUREAT_PRODUCT_DATA:{products:{'en-fixture':hinted}},luxImageSource:src=>src,dispatchEvent(){}},
    location:new URL('https://example.test/en/product/'),matchMedia:query=>{assert.equal(query,preloadMedia);return {matches};},
    document:{documentElement:{lang:'en'},querySelector:selector=>selector==='[data-caviar-grid]'?grid:null}
  });
  assert(grid.innerHTML.includes(matches?'loading="eager"':'loading="lazy"'));
  assert(!grid.innerHTML.includes('data-buy-soon'));
  assert(grid.innerHTML.includes(matches?`sizes="${preloadSizes}"`:'sizes="auto,'));
}
console.log('PASS only preloaded cards use the exact head sizes instead of the lazy observer.');

const categoryGrid={innerHTML:''};
const grouped={products:{...catalog.products,'en-other':{id:'other',url:'/en/product/other/',title:'Unrelated',category:'other'}}};
grouped.products['en-fixture'].categories=['truffle','olive-oil'];
vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
  URL,Event,window:{LUXUREAT_PRODUCT_DATA:grouped,luxImageSource:src=>src,dispatchEvent(){}},
  location:new URL('https://example.test/en/olive-oil/'),
  document:{documentElement:{lang:'en'},querySelector:selector=>selector==='[data-caviar-grid]'?categoryGrid:
    selector.startsWith('a[data-product-category]')?{dataset:{productCategory:'olive-oil'}}:null}
});
assert(categoryGrid.innerHTML.includes('href="/en/product/edited/"'));
assert(!categoryGrid.innerHTML.includes('Unrelated'));
console.log('PASS category cards keep product permalinks and respect secondary memberships.');

for (const lang of ['zh', 'en']) {
  const key = lang + '-plain', plain = {
    id: 'plain', url:'/product/edited/', priceText:'', cardDesc:'', title: 'Current title', desc: 'Description', brand: 'A <Brand>',
    unit: '30 g', category: 'sample', image: '', thumbnail: '', imageSrcset: 'old.jpg 400w'
  };
  const context = {
    URL,Event, window: { LUXUREAT_PRODUCT_DATA: { products: {[key]: plain} }, dispatchEvent() {},
      luxImageSource() { throw new Error('Empty image must not be resolved'); } },
    location:new URL('https://example.test/product/'), document: { documentElement: {lang},
      querySelector: s => s === '[data-caviar-grid]' ? grid : null }
  };
  vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()')) +
    source.slice(source.indexOf('function luxProductRecommendations'), source.indexOf('function luxBindRecentNav')) +
    ';renderLuxProductCatalog();', context);
  const related = context.luxProductRecommendations({[key]:plain}, 'current', plain, lang, {detail:'Details'});
  for (const html of [grid.innerHTML, related]) {
    assert(!html.includes('Description') && !html.includes(' / 30 g'));
    assert(!html.includes('<img') && !html.includes('old.jpg'));
    assert(html.includes('A &lt;Brand&gt;') && html.includes('30 g'));
    assert(html.includes('Current title') && html.includes('/product/edited/'));
  }
  plain.priceText = 'Sale <edited>';
  context.renderLuxProductCatalog();
  const offer = context.luxProductRecommendations({[key]:plain}, 'current', plain, lang, {detail:'Details'});
  for (const html of [grid.innerHTML, offer]) assert(html.includes('Sale &lt;edited&gt;'));
}
console.log('PASS photo-free product cards and recommendations in both languages.');
