const {readScript} = require('../scripts/js-sources.cjs');
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = readScript('journal');
const prefix = source.slice(source.indexOf('  const render = async (id, push)'), source.indexOf('    setReaderHash(', source.indexOf('  const render = async (id, push)')));
const article = {source: 'en-recipe-current', lang: 'en', type: 'recipe', title: 'Current WP title', bodySlots: {ingredients: [], steps: [], nutrition: [], extraHtml: ''}};
async function run({record = {source: article.source, lang: 'en', kind: 'recipe', recipeArticle: article}, ok = true, cancel = false} = {}) {
  const context = {showReaderError: (title,id)=>{context.failed=id;},enterView() {}, showReaderLoading: () => {}, readerRequest: 0, lang: 'en', articles: {'en-recipe-current': {type: 'recipe', title: 'Index title', recipe: {steps: ['Forbidden stale step']}}}, window: {LUXUREAT_WP_CONTENT: '/wp-json/luxureat/v1/content/'}, shown: 0, location: {assign: url => context.navigated = url}, fetch: async (url, options) => {context.request = {url, options}; if (cancel) context.readerRequest++; return {ok, json: async () => record};}};
  vm.createContext(context); vm.runInContext(prefix + '\nshown++; }; globalThis.render = render;', context);
  await context.render('en-recipe-current', false); return context;
}
(async () => {
  const current = await run(); assert.equal(current.shown, 1); assert.equal(current.articles['en-recipe-current'].title, article.title); assert.equal(current.request.url, '/wp-json/luxureat/v1/content/recipe/en/en-recipe-current');
  assert.equal(current.articles['en-recipe-current'].bodySlots.steps.length, 0, 'Empty steps must not use legacy recipe steps');
  for (const bad of [{ok: false}, {record: {source: 'other', lang: 'en', kind: 'recipe', recipeArticle: article}}, {record: {source: article.source, lang: 'zh', kind: 'recipe', recipeArticle: article}}, {record: {source: article.source, lang: 'en', kind: 'recipe', recipeArticle: {...article, bodySlots: null}}}]) {
    const result = await run(bad); assert.equal(result.shown, 0); assert.equal(result.navigated, undefined); assert.equal(result.failed, 'en-recipe-current');
  }
  const cancelled = await run({cancel: true}); assert.equal(cancelled.shown, 0); assert.equal(cancelled.navigated, undefined); assert.equal(cancelled.articles['en-recipe-current'].title, 'Index title');
  assert(source.includes('slots?.extraHtml') && source.includes('slots ? item : escapeHtml(item)'), 'Current authored tails and inline list formatting must be rendered');
  console.log('PASS recipe lazy body, public identity checks, in-dialog failure/retry, intentional empty lists, native formatting/tails and cancelled response isolation.');
})().catch(error => {console.error(error); process.exitCode = 1;});

const recipeStart = source.indexOf('    if (article.type === "recipe" && article.recipe) {');
const recipeEnd = source.indexOf('    const articleSections = ', recipeStart);
assert(recipeStart >= 0 && recipeEnd > recipeStart);
const recipeView = new vm.Script('(() => {\n' + source.slice(recipeStart, recipeEnd) + '\n})();');
function renderFixture(slots) {
  const body = {};
  recipeView.runInNewContext({
    article: {...article, recipe: {}, bodySlots: {...article.bodySlots, ...slots}},
    window: {LUXUREAT_WP_CONTENT: true}, body, pageHref: () => '', localized: (_, en) => en,
    copy: {}, textHero: () => '', topicArt: () => '', showReader() {}, escapeHtml: String
  });
  return body.innerHTML;
}
const fixture = renderFixture({
  ingredients: ['Sample ingredient'], steps: ['Sample step'],
  ingredientsMediaHtml: '<figure id="items"></figure>',
  stepsMediaHtml: '<figure id="clip1"></figure><figure id="clip2"></figure>',
  extraHtml: '<p>Finish here.</p><figure id="dish"></figure><p>More recipes</p>'
});
assert.match(fixture, /<ul><li>Sample ingredient<\/li><\/ul>\s*<figure id="items"><\/figure>\s*<\/aside>/);
assert.match(fixture, /<ol><li>Sample step<\/li><\/ol>\s*<figure id="clip1"><\/figure><figure id="clip2"><\/figure>\s*<\/div>/);
assert.match(fixture, /<div class="lux-cms-prose"><p>Finish here\.<\/p><figure id="dish"><\/figure><p>More recipes<\/p><\/div>/);
assert.doesNotMatch(renderFixture({}), /<figure|undefined/);
console.log('PASS recipe dialog keeps media after the correct lists, preserves prose order and accepts older responses.');

const reader = fs.readFileSync('theme/assets/js/reader-share.js', 'utf8');
const prepare = new vm.Script(reader.slice(reader.indexOf('function luxPrepareStepPlayer('), reader.indexOf('const luxPreparePublishedArticles')));
for (const lang of ['zh', 'en']) {
  const zh = lang === 'zh';
  const element = () => Object.assign(new EventTarget(), {
    setAttribute(name, value) { this[name] = value; }, hasAttribute() { return false; },
    focus() {}, style: {setProperty() {}}, querySelector: () => element()
  });
  const toggle = element(), seek = element(), clock = element(), expand = element();
  const player = Object.assign(element(), {
    querySelector: key => ({'[data-step-toggle]': toggle, input: seek, span: clock, '[data-step-expand]': expand})[key],
    prepend(media) { this.firstChild = media; }
  });
  const video = Object.assign(element(), {
    controls: true, paused: true, currentTime: 0, duration: NaN,
    before(wrapper) { assert.equal(wrapper, player); },
    async play() { this.paused = false; this.dispatchEvent(new Event('play')); },
    pause() { this.paused = true; this.dispatchEvent(new Event('pause')); }
  });
  const live = {controls: true};
  const figure = (media, textContent) => ({
    querySelector: key => key === 'figcaption' ? {textContent} : media.controls ? media : null
  });
  const figures = [figure(video, zh ? 'AI 示意' : 'AI-generated'), figure(live, zh ? '实拍' : 'Live')];
  const root = {matches: () => zh, querySelector: () => !zh, querySelectorAll: key => key === 'figure.lux-recipe-steps-media' ? figures : []};
  const context = {window: {}, luxPrepareRecipeTables() {}, document: {documentElement: {lang}, createElement: () => player}};
  prepare.runInNewContext(context);
  context.window.luxPrepareArticle(root);
  context.window.luxPrepareArticle(root);
  assert.equal(player.firstChild, video);
  assert.match(player.innerHTML, /class="lux-step-controls"/);
  assert(!video.controls && live.controls && seek.disabled);
  video.duration = 17;
  video.dispatchEvent(new Event('durationchange'));
  toggle.dispatchEvent(new Event('click'));
  assert.equal(toggle.title, zh ? '暂停' : 'Pause');
  video.dispatchEvent(new Event('click'));
  seek.value = '15.5';
  seek.dispatchEvent(new Event('input'));
  video.dispatchEvent(new Event('seeked'));
  assert.equal(video.currentTime, 15.5);
  assert.equal(clock.textContent, '0:15 / 0:17');
  assert(video.paused && !video.controls && !seek.disabled);
  video.ended = true;
  video.dispatchEvent(new Event('ended'));
  assert.equal(toggle.title, zh ? '重播' : 'Replay');
  assert(!video.controls && live.controls);
}
console.log('PASS bilingual step controls, paused seeking, replay state and native live footage.');
