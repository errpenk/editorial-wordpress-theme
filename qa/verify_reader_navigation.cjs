const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const journal = fs.readFileSync('theme/assets/js/journal.js', 'utf8');
const enterView = journal.slice(journal.indexOf('  const enterView ='), journal.indexOf('  const setReaderHash ='));
function reader(state) {
  const context = { window: {luxReaderPosition: panel => ({top: panel.scrollTop})}, history: { state }, body: { scrollTop: 0 }, stack: [], currentId: '', restoringEntry: true };
  vm.runInNewContext(enterView + '\nthis.enter = enterView;', context);
  return context;
}

const first = reader(null);
first.enter('parent', false);
first.body.scrollTop = 482;
first.enter('child', true);
first.enter('child', true);
assert.equal(first.stack.length, 1, 'Retrying the same text must not add another Back step');
assert.equal(first.stack[0].top, 482, 'Save the parent position before painting a loading indicator');
const reloaded = reader({luxReaderTrail: {id: 'child', parents: first.stack}});
reloaded.enter('child', false);
assert.equal(reloaded.stack[0].id, 'parent', 'Back must work as soon as the reloaded reader opens');
const fresh = reader(reloaded.history.state);
fresh.enter('unrelated', false);
assert.equal(fresh.stack.length, 0, 'Another text must not inherit stale Back steps');
console.log('PASS nested reader position, reload, retry and fresh entry.');

const links = fs.readFileSync('theme/assets/js/content-links.js', 'utf8');
const controls = links.slice(links.indexOf('  window.luxUpdateReaderBack ='), links.indexOf('  let closing ='));
function checkBack(arrival, kind, localSteps, depth, hidden) {
  const panel = { dataset: {} };
  const button = {};
  const context = { window: {}, arrival };
  vm.runInNewContext(controls, context);
  context.window.luxUpdateReaderBack(panel, button, kind, localSteps);
  assert.equal(panel.dataset.linkDepth, String(depth));
  assert.equal(button.hidden, hidden);
}
for (const kind of ['reader', 'product']) {
  checkBack(null, kind, 0, 0, true);
  checkBack(null, kind, 1, 1, false);
  checkBack(null, kind, 2, 2, false);
  const firstLink = {panel: kind, depth: 1, fromReader: true};
  checkBack(firstLink, kind, 0, 1, false);
  checkBack(firstLink, kind, 1, 2, false);
  checkBack({...firstLink, depth: 2}, kind, 0, 2, false);
  checkBack({panel: kind, fromReader: true}, kind, 0, 1, false);
  checkBack({panel: kind, depth: 1, fromReader: false}, kind, 0, 1, true);
}
console.log('PASS Back appears on the second text view, including the first link followed within a reader.');

const alignCode = links.slice(links.indexOf('  let stopAligning;'), links.indexOf('  window.luxRestoreReaderPosition'));
const scheduled = new Map();
const handlers = {};
let y = 100;
const anchor = { href: 'https://example.test/next/', isConnected: true, getClientRects: () => [1], getBoundingClientRect: () => ({ top: y }) };
const page = { body: {}, contains: () => true, querySelectorAll: () => [anchor], addEventListener() {} };
const sandbox = {
  document: page, location: {href: 'https://example.test/first/'}, AbortController,
  window: { addEventListener(type, cb) { handlers[type] = cb; }, scrollBy({top}) { y -= top; } },
  ResizeObserver: class { observe() {} disconnect() {} },
  setTimeout(fn, delay) { scheduled.set(delay, fn); return delay; },
  clearTimeout(id) { scheduled.delete(id); }, requestAnimationFrame(fn) { fn(); },
};
vm.runInNewContext(alignCode + '\nthis.alignAnchor = alignAnchor;', sandbox);
sandbox.alignAnchor(page, { link: anchor.href, occurrence: 0, offset: 100 });
y += 29;
scheduled.get(150)();
assert.equal(y, 100, 'Restore a link shifted by a late line wrap even if page height stays constant');
handlers.wheel();
assert.equal(scheduled.size, 0, 'Manual scrolling cancels any remaining corrections');
console.log('PASS late linked-page offset correction and cancellation on user input.');

// A related article can be a button with no href. Reflow after images load
// must preserve the tapped card's position, including repeated destinations.
const relatedCard = { ...anchor, dataset: {readerRelated: 'en-academy-example'} };
delete relatedCard.href;
const relatedPanel = {
  ...page, firstElementChild:{}, scrollTop: 290,
  querySelectorAll: selector => selector === '[data-reader-related]' ? [{...relatedCard}, relatedCard] : [],
  scrollBy({top}) { y -= top; },
};
const capture = links.slice(links.indexOf('  let readerTrigger;'), links.indexOf('  let stopAligning;'));
vm.runInNewContext(capture + '\nthis.capture = (panel,node) => {readerTrigger=node;return window.luxReaderPosition(panel);};',sandbox);
const savedCard = sandbox.capture(relatedPanel, relatedCard);
assert.equal(savedCard.occurrence, 1);
y += 120;
sandbox.alignAnchor(relatedPanel, savedCard);
assert.equal(y, savedCard.offset);
handlers.touchstart();
assert.equal(scheduled.size, 0);

// WordPress URLs replace inferred slugs. A legacy bookmark may point to a
// record outside the local index, so model the public detail response too.
(async () => {
  const block = links.slice(links.indexOf('  const language ='), links.indexOf('  redirect();')) +
    links.slice(links.indexOf('  const controls ='), links.indexOf('  new MutationObserver', links.indexOf('  const enhance =')));
  const root = 'https://example.test';
  const pages = {blog:{url:'/en/reports/'},recipe:{url:'/en/dishes/'},brand:{url:'/en/calendar/'},
    gallery:{url:'/en/photos/'},'about-us':{url:'/en/team/'}};
  const articles = {'en-academy-one':{url:'/en/custom/?view=recent'},'en-academy-gone':{url:''}};
  const window = {LUXUREAT_SHARED:{pages},LUXUREAT_ACADEMY_DATA:{articles},LUXUREAT_WP_CONTENT:'/api/',
    LUXUREAT_BRAND_NEWS:[{id:'one',url:'/en/press/one-custom/'}]};
  const location = new URL(root + '/en/');
  let ready;
  const document = {documentElement:{lang:'en'},readyState:'loading',addEventListener:(type,fn)=>{if(type==='DOMContentLoaded')ready=fn;}};
  const context = {window, location, document,URL,URLSearchParams};
  let replaced = '', calls = 0;
  location.replace = dest => {replaced=dest;};
  context.fetch = async path => {
    calls++;
    assert.equal(path, '/api/recipe/en/en-recipe-two');
    return {ok:true,json:async()=>({source:'en-recipe-two',kind:'recipe',lang:'en',url:'/en/plates/two/'})};
  };
  vm.runInNewContext(block + '\nthis.resolve=redirect;this.enhance=enhance;', context);
  assert.equal(window.luxTextPageHref('en-academy-one'), root + '/en/custom/?view=recent');
  assert.equal(window.luxTextPageHref('en-academy-gone'), '');
  assert.equal(window.luxTextPageHref('en-academy-missing'), '');
  assert.equal(window.luxTextPageHref('en-recipe-two'), '');
  for (const [incoming, expected] of [
    ['/en/blog/?article=one&ref=demo', '/en/custom/?view=recent&ref=demo'],
    ['/en/#reader-en-academy-one', '/en/custom/?view=recent'],
    ['/en/calendar/#news-one', '/en/press/one-custom/'],
    ['/en/#event-one', '/en/calendar/#event-one'],
    ['/en/photos/#event-one', ''],
    ['/en/calendar/#event-one', ''],
    ['/en/blog/?article=gone', ''],
    ['/en/#reader-en-story-one','/en/team/#reader-en-story-one'],
    ['/en/#reader-en-academy-tartare','/en/reports/#tartare'],
    ['/en/dishes/?recipe=two', '/en/plates/two/']
  ]) {
    replaced = '';
    location.href = root + incoming;
    await context.resolve();
    assert.equal(replaced, expected ? root + expected : '', incoming);
  }
  assert.equal(calls, 1, 'Only the unloaded legacy recipe needs a public lookup');
  for (const url of ['', 'javascript:alert(1)', '//external.test/']) {
    articles['en-academy-one'].url = url;
    assert.equal(window.luxTextPageHref('en-academy-one'), '');
  }
  const delayed = {getAttribute:()=>'#',matches:()=>true,dataset:{readerOpen:'en-recipe-late'},hasAttribute:()=>false};
  document.querySelectorAll=()=>[delayed];
  window.LUXUREAT_ARTICLE_DATA={articles:{'en-recipe-late':{url:'/en/plates/late/'}}};
  ready();
  assert.equal(delayed.href, root + '/en/plates/late/');
  const link = {getAttribute:()=>'/edited/#reader-en-academy-one',href:root+'/edited/#reader-en-academy-one',
    matches:()=>true,dataset:{readerOpen:'en-academy-one'}};
  context.enhance({querySelectorAll:()=>[link]});
  assert.equal(link.href, root + '/edited/#reader-en-academy-one');
  context.fetch = async()=>({ok:true,json:async()=>({source:'en-recipe-other',kind:'recipe',lang:'en',url:'/wrong/'})});
  replaced = '';
  await context.resolve();
  assert.equal(replaced, '');
  console.log('PASS published permalinks, manual destinations, unavailable records and legacy bookmark lookup.');
})().catch(error=>{console.error(error);process.exitCode=1;});
