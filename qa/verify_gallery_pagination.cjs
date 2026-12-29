const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const script = fs.readFileSync('theme/assets/js/gallery.js', 'utf8');
const start = script.indexOf('  const albumPages =');
const code = script.slice(start, script.indexOf('  filterMatches();', start));
const paginate = vm.runInNewContext(code + '\nalbumPages');
const items = [6, 6, 6, 4].flatMap((n, eventId) =>
  Array.from({length: n}, (_, index) => ({eventId: String(eventId), id: eventId + '-' + index})));
for (const size of [10, 20, 24, 50, 100]) {
  const pages = Array.from(paginate(items, size));
  assert.equal(pages.length, size === 10 ? 3 : size === 20 ? 2 : 1);
  assert.deepEqual(pages.flat(2), items);
  assert.deepEqual(pages.flat().map(album => album.length), [6, 6, 6, 4]);
  for (const page of pages) assert.ok(page.flat().length <= size);
}
assert.equal(paginate([], 20).length, 0);
assert.deepEqual(Array.from(paginate(items.slice(0, 6), 4), page => page.flat().length), [4, 2]);

const albumCode = script.slice(script.indexOf('  const escapeHtml ='),script.indexOf('  const flagBase ='));
const groupCode = script.slice(script.indexOf('  const group ='),script.indexOf('  const filterMatches ='));
const event = {en: {articleTitle:'Current title', city:'Location'}};
const overrides = {sample:{intro:'Edited & current',flag:'demo',productUrl:'/en/product/',productLabel:'Current catalogue'}};
const shared = {pages:{brand:{url:'/en/program/'}}, copy:{'gallery-event':'Open <event>', 'gallery-related':'More & related'}};
const context = {window:{LUXUREAT_PAGE_PANELS:overrides,LUXUREAT_SHARED:shared},events:new Map([['sample',event]]),location:new URL('https://example.test/en/albums/'),
  URL,lang:'en',card:()=>'',eventCounts:new Map(),flagBase:'https://example.test/flags/'};
const render = vm.runInNewContext(albumCode + groupCode + '\ngroup',context);
const album = [{eventId:'sample'}];
const eventHTML = render(album);
assert.match(eventHTML,/Edited &amp; current/);
assert.match(eventHTML,/demo\.svg/);
assert.match(eventHTML,/href="\/en\/program\/#event-sample"/);
assert.match(eventHTML,/Open &lt;event&gt;/);
assert.match(eventHTML,/More &amp; related/);
for(const url of ['', '//external.test/', 'javascript:alert(1)']) {
  shared.pages.brand.url=url;
  assert(!render(album).includes('#event-sample'));
}
assert.match(eventHTML,/Current catalogue/);
event.galleryCollection=true;
event.en.productUrl=''; event.en.productLabel='';
event.en.subtitle='Album subtitle';
assert(!render(album).includes('Current catalogue'), 'Explicitly removed native links stay removed.');
assert(render(album).includes('Album subtitle'));
event.en.productUrl='//other.test/'; event.en.productLabel='Rejected';
assert(!render(album).includes('Rejected'));
console.log('PASS published gallery captions, controls, native fields and empty link preservation.');
