const assert = require('node:assert/strict');
const vm = require('node:vm');
const {readScript} = require('../scripts/js-sources.cjs');
const journal = new vm.Script(readScript('journal'));

async function render(lang, selector, data) {
  const elements = new Map();
  const element = key => {
    if (!elements.has(key)) elements.set(key, {
      dataset: {}, children: [], value: '', innerHTML: '',
      addEventListener(type, callback) { this[type] = callback; },
      querySelector: element, getAttribute: () => '', after() {}, focus() {},
    });
    return elements.get(key);
  };
  const page = element(selector);
  let initialize;
  const document = {
    documentElement: {lang}, readyState: 'loading', createElement: element,
    addEventListener(type, listener) { if (type === 'DOMContentLoaded') initialize = listener; },
    querySelector: key => key === selector ? page : null,
    querySelectorAll: () => [],
  };
  const window = {LUXUREAT_WP_CONTENT: '/api/', ...data};
  journal.runInNewContext({
    document, window, URL, URLSearchParams, location: new URL('https://example.test/'),
    luxCreatePagination: () => ({}),
  });
  await initialize();
  return {page, element};
}

(async () => {
  for (const lang of ['en', 'zh']) {
    const {page: news} = await render(lang, '[data-news-center]', {
      LUXUREAT_BRAND_NEWS: [
        {id: 'current', url: '/news/current/', [lang]: {title: 'Current & live'}},
        {id: 'hidden', url: '', [lang]: {title: 'Unpublished'}},
      ],
    });
    assert.match(news.innerHTML, /Current &amp; live/);
    assert.doesNotMatch(news.innerHTML, /Unpublished/);

    const make = (name, recipe) => ({title: name, type: 'recipe', lang, url: '/recipe/' + name + '/', recipe});
    const {page, element} = await render(lang, '[data-recipe-library-app]', {
      LUXUREAT_SHARED: {recipeFilters: {
        regions: {local: 'Local & fresh', abroad: 'Overseas'},
        ingredients: {custom: 'New ingredient', hidden: '', egg: 'Egg'},
      }},
      LUXUREAT_ARTICLE_DATA: {articles: {
        first: make('One', {regionIds: ['local'], ingredientIds: ['hidden', 'custom', 'deleted']}),
        second: make('Two', {regionIds: ['abroad'], ingredientIds: ['egg']}),
        third: make('Eggs', {region: 'Italy', regionIds: [], ingredientIds: []}),
      }},
    });
    const grid = element('[data-recipe-grid]');
    const region = element('[data-recipe-region]');
    const ingredient = element('[data-recipe-ingredient]');
    assert.match(page.innerHTML, /Local &amp; fresh/);
    assert.match(page.innerHTML, /New ingredient/);
    assert.doesNotMatch(page.innerHTML, /value="hidden"|value="deleted"|value="italy"/);
    assert.match(grid.innerHTML, /<i>New ingredient<\/i>/);
    assert.doesNotMatch(grid.innerHTML, /<i><\/i>/);
    ingredient.value = 'egg'; ingredient.change();
    assert.match(grid.innerHTML, /<strong>Two<\/strong>/);
    assert.doesNotMatch(grid.innerHTML, /<strong>Eggs<\/strong>/);
    region.value = 'local'; region.change();
    assert.equal(grid.innerHTML, '');
    assert.equal(element('[data-recipe-empty]').hidden, false);
    element('[data-recipe-clear]').click();
    assert.match(element('[data-recipe-count]').textContent, /^3 /);
  }
  assert.doesNotMatch(readScript('core'), /luxDeferredScripts|LUXUREAT_IMAGE_VARIANTS/);
  console.log('PASS news-only initialization and bilingual recipe filters use WordPress choices and respect cleared fields.');
})().catch(error => { console.error(error); process.exitCode = 1; });
