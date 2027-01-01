const {readScript} = require('../scripts/js-sources.cjs');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = readScript('journal');
const start = source.indexOf('  const renderEvent = async');
const renderer = source.slice(source.indexOf('function createLuxBrandViews('), source.indexOf('async function initLuxReader')) + source.slice(start, source.indexOf('  const renderBrandNews =', start));
const destinations = source.slice(source.indexOf('  const nativeHref ='), source.indexOf('  renderLuxRecipeLibrary({'));
const record = {source: 'event-one', lang: 'en', kind: 'event', cmsHtml: '<section><h3>Current WP heading</h3><p>Current prose</p></section><blockquote>Current quote</blockquote>', event: {id: 'event-one', previewImage: 'cover.webp', en: {articleTitle: 'Current WP title', subtitle: 'Event subtitle', intro: 'Event intro'}}};
async function run({value = record, ok = true, cancel = false, missingIndex = false, galleryUrl = '/en/photos/'} = {}) {
  const context = {enterView() {}, showReaderLoading: () => {}, readerRequest: 0, events: missingIndex ? [] : [{id: 'event-one', en: {sections: [['Forbidden old heading', 'Old prose']], quote: 'Forbidden old quote'}}], window: {LUXUREAT_WP_CONTENT: '/wp-json/luxureat/v1/content/'}, lang: 'en', body: {innerHTML: ''}, labels: () => ({}), escapeHtml: s => s, shown: 0, showReader: () => {context.shown++;}, fetch: async (url, options) => {context.call = {url, options}; if (cancel) context.readerRequest++; return {ok, json: async () => value};}};
  Object.assign(context, {
    URL, location:new URL('https://example.test/en/program/'), history:{replaceState(){}}, formatTitle:s=>s,
    brandNews: [{id:'press',url:'/en/reports/one/',eventId:'event-one',en:{title:'Published report'}},
      {id:'hidden',url:'',eventId:'event-one',en:{title:'Hidden report'}}],
    galleryItems: [{eventId:'event-one',imageAlt:'',src:'/preview.webp'}],
    shared:{pages:{brand:{url:'/en/program/'},gallery:{url:galleryUrl}}},
    escapeHtml:s=>String(s??'').replaceAll('<','&lt;').replaceAll('>','&gt;'),
    editorial:key=>({'event-upcoming':'Future fair','event-past':'Past fair','event-gallery-cta':'Visit <album>'})[key] || ''
  });
  vm.createContext(context);
  vm.runInContext(fs.readFileSync('theme/assets/js/event-utils.js', 'utf8'), context);
  vm.runInContext(destinations + renderer + '\nconst {eventView} = createLuxBrandViews({...globalThis, eventHref, newsHref, detailHref}); globalThis.render = renderEvent;', context);
  await context.render('event-one');
  return context;
}
(async () => {
  const result = await run(); assert.equal(result.shown, 1); assert(result.body.innerHTML.includes(record.cmsHtml)); assert.equal(result.call.url, '/wp-json/luxureat/v1/content/event/en/event-one');
  assert.match(result.body.innerHTML, /lux-event-reader-intro[\s\S]*Current WP title[\s\S]*Event subtitle[\s\S]*Event intro[\s\S]*<\/header>/);
  assert.match(result.body.innerHTML, /lux-event-reader-article">\s*<figure><img [^>]*src="cover\.webp"/);
  const future = await run({value: {...record, event: {...record.event, startDate: '2999-01-01', endDate: '2999-01-02'}}});
  assert.match(future.body.innerHTML, /Future fair/);
  assert.doesNotMatch(future.body.innerHTML, /Past fair|Hidden report/);
  assert.match(future.body.innerHTML, /\/en\/reports\/one\//);
  assert.match(future.body.innerHTML, /\/en\/photos\/#event-event-one/);
  assert.match(future.body.innerHTML, /Visit &lt;album&gt;/);
  assert.match(future.body.innerHTML, /preview\.webp" alt=""/);
  for (const galleryUrl of ['', '//external.test/', 'javascript:alert(1)']) {
    const hidden = await run({galleryUrl});
    assert.doesNotMatch(hidden.body.innerHTML, /Visit &lt;album|preview\.webp/);
  }
  const empty = await run({value: {...record, cmsHtml: ''}}); assert.equal(empty.shown, 1); assert.doesNotMatch(empty.body.innerHTML, /Current prose|Old prose|Old quote/);
  const direct = await run({missingIndex: true}); assert.equal(direct.shown, 1, 'A direct WP event hash must work without a stale theme index record');
  for (const options of [{ok: false}, {value: {...record, lang: 'zh'}}, {value: {...record, event: {id: 'other', en: {}}}}, {value: {...record, cmsHtml: null}}]) {
    const failed = await run(options); assert.equal(failed.shown, 1); assert(failed.body.innerHTML.includes('Retry') && !failed.body.innerHTML.includes('Old prose'));
  }
  const cancelled = await run({cancel: true}); assert.equal(cancelled.shown, 0); assert.equal(cancelled.body.innerHTML, '');
  console.log('PASS event lazy native body/quote/video, direct hashes, intentional empty body, strict public identity, cancelled responses and retryable failure without reload loops or old-copy fallback.');
})().catch(error => {console.error(error);process.exitCode = 1;});
