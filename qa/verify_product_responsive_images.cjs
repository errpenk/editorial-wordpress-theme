const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync('theme/assets/js/products.js','utf8');
const block=source.slice(source.indexOf("    template.content.querySelectorAll('img')"),source.indexOf('    window.luxTrack?.("view_item"'));
const image=(src,slot='main')=>({
  srcset:'',loading:slot==='main'?'eager':'lazy',getAttribute:name=>name==='src'?src:null,
  hasAttribute:name=>slot==='main'&&name==='data-product-main-image',
  classList:{contains:name=>slot==="."+name},
  closest:selector=>slot===selector?{}:null,setAttribute(name,value){this[name]=value;}
});
const main=image('https://example.test/current.webp');
const thumb=image('https://example.test/current.webp','.lux-product-thumbs');
const storage=image('https://example.test/current.webp','.lux-product-storage-thumbs');
const logo=image('https://example.test/current.webp','.lux-product-storage-logo');
const story=image('https://example.test/current.webp','story');
const authored=image('https://example.test/current.webp');authored.srcset='authored.webp 600w';
const unknown=image('https://example.test/new-unresolved.webp');
const images=[main,thumb,storage,logo,story,authored,unknown];
let inserted=false;
const poster={dataset:{},getAttribute:name=>name==='poster'?'https://example.test/current.webp':null,setAttribute(name,value){this[name]=value;},removeAttribute(name){assert.equal(name,'poster');this.removed=true;}};
const content={querySelectorAll:selector=>{assert.equal(inserted,false);return selector==='img'?images:[poster];}};
for (const mainImageSizes of [undefined, '(max-width: 1023px) 140vw, 70vw']) {
  inserted=false;
  main.srcset='';
  vm.runInNewContext(block,{
    Event,window:{dispatchEvent(event){assert(inserted);assert.equal(event.type,'lux:product-rendered');}},
    template:{content},product:{mainImageSizes,responsiveImages:{'https://example.test/current.webp':{width:1200,height:800,srcset:'phone.webp 300w, current.webp 1200w'}}},
    body:{replaceChildren(value){
      assert.equal(value,content);
      assert.equal(main.srcset,'phone.webp 300w, current.webp 1200w');
      assert.equal(main.sizes,mainImageSizes || '(max-width: 1023px) 100vw, 50vw');
      inserted=true;
    }}
  });
  assert(inserted);
}
assert.equal(logo.sizes,'auto, min(44vw, 423px)');
assert.equal(thumb.sizes,'90px');assert.equal(main.width,1200);
assert.equal(storage.sizes,'auto, 230px');
assert.equal(story.sizes,'auto, (max-width: 767px) calc(100vw - 56px), 50vw');
assert.equal(authored.srcset,'authored.webp 600w');assert.equal(unknown.srcset,'');
console.log('PASS dialog receives current WP candidates before insertion; thumbnail widths, authored sources and unresolved images preserved.');

assert(poster.removed);assert.equal(poster.dataset.luxPoster,'https://example.test/current.webp');assert(poster.dataset.luxPosterSrcset.includes('phone.webp'));

const grid={innerHTML:''};
const catalog={products:{'en-fixture':{id:'fixture',title:'Current product',desc:'Summary',unit:'100 g',category:'truffle',thumbnail:'https://example.test/phone.webp',imageSrcset:'https://example.test/phone.webp 300w, https://example.test/full.webp 1200w'}}};
vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
  URL,Event,window:{LUXUREAT_SHARED:{copy:{'product-buy':'Current <buy>'}},LUXUREAT_PRODUCT_DATA:catalog,luxImageSource:src=>src,dispatchEvent:event=>assert.equal(event.type,'lux:product-rendered')},location:{pathname:'/en/product/',href:'https://example.test/en/product/'},document:{documentElement:{lang:'en'},querySelector:selector=>selector === '[data-caviar-grid]' ? grid : null}
});
assert(grid.innerHTML.includes('srcset="https://example.test/phone.webp 300w, https://example.test/full.webp 1200w"'));
assert(grid.innerHTML.includes('data-buy-soon') && grid.innerHTML.includes('Current &lt;buy&gt;'));
assert(grid.innerHTML.includes('sizes="auto,'));assert(grid.innerHTML.includes('data-product-open="en-fixture"'));
console.log('PASS product catalog candidates are present at insertion, retaining current product fields and detail controls.');

const preloadMedia='(min-width: 1024px)', preloadSizes='(max-width: 767px) 70vw, (max-width: 1023px) 46.667vw, 35vw';
const hinted={...catalog.products['en-fixture'],preloadMedia,preloadSizes};
for (const matches of [true,false]) {
  vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
    URL,Event,window:{LUXUREAT_PRODUCT_DATA:{products:{'en-fixture':hinted}},luxImageSource:src=>src,dispatchEvent(){}},
    location:{pathname:'/en/product/'},matchMedia:query=>{assert.equal(query,preloadMedia);return {matches};},
    document:{documentElement:{lang:'en'},querySelector:selector=>selector==='[data-caviar-grid]'?grid:null}
  });
  assert(grid.innerHTML.includes(matches?'loading="eager"':'loading="lazy"'));
  assert(!grid.innerHTML.includes('data-buy-soon'));
  assert(grid.innerHTML.includes(matches?`sizes="${preloadSizes}"`:'sizes="auto,'));
}
console.log('PASS only preloaded cards use the exact head sizes instead of the lazy observer.');

assert.equal(poster.width,1200);assert.equal(poster.height,800);

const categoryGrid={innerHTML:''};
const grouped={products:{...catalog.products,'en-other':{id:'other',title:'Unrelated',category:'other'}}};
grouped.products['en-fixture'].categories=['truffle','olive-oil'];
vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()'))+';renderLuxProductCatalog();',{
  URL,Event,window:{LUXUREAT_PRODUCT_DATA:grouped,luxImageSource:src=>src,dispatchEvent(){}},
  location:{pathname:'/en/olive-oil/',href:'https://example.test/en/olive-oil/'},
  document:{documentElement:{lang:'en'},querySelector:selector=>selector==='[data-caviar-grid]'?categoryGrid:
    selector.startsWith('a[data-product-category]')?{dataset:{productCategory:'olive-oil'}}:null}
});
assert(categoryGrid.innerHTML.includes('href="/en/product/fixture/"'));
assert(!categoryGrid.innerHTML.includes('Unrelated'));
console.log('PASS category cards keep product permalinks and respect secondary memberships.');

for (const lang of ['zh', 'en']) {
  const key = lang + '-plain', plain = {
    id: 'plain', title: 'Current title', desc: 'Description', brand: 'A <Brand>',
    unit: '30 g', category: 'sample', image: '', thumbnail: '', imageSrcset: 'old.jpg 400w'
  };
  const context = {
    Event, window: { LUXUREAT_PRODUCT_DATA: { products: {[key]: plain} }, dispatchEvent() {},
      luxImageSource() { throw new Error('Empty image must not be resolved'); } },
    location: {pathname: '/product/'}, document: { documentElement: {lang},
      querySelector: s => s === '[data-caviar-grid]' ? grid : null }
  };
  vm.runInNewContext(source.slice(0,source.indexOf('function syncLuxProductBindings()')) +
    source.slice(source.indexOf('const luxProductMoney ='), source.indexOf('function luxBindRecentNav')) +
    ';renderLuxProductCatalog();', context);
  const related = context.luxProductRecommendations({[key]:plain}, 'current', plain, lang, {detail:'Details'}, true);
  for (const html of [grid.innerHTML, related]) {
    assert(!html.includes('<img') && !html.includes('old.jpg'));
    assert(html.includes('A &lt;Brand&gt;') && html.includes('30 g'));
    assert(html.includes('Current title') && html.includes('/product/plain/'));
  }
}
console.log('PASS photo-free product cards and recommendations in both languages.');
