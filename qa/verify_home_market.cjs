const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('theme/assets/js/home-interactions.js', 'utf8');
const marketScript = source.slice(source.indexOf('if (market?.'), source.indexOf('// Each photograph'));
const slides = Array.from({length: 4}, (_, i) => ({
  complete: true, naturalWidth: 1024,
  decode: () => Promise.resolve(),
  animate({opacity: [from, to]}) {
    assert.equal(from, 1 - to);
    assert.equal(to, Number(this.classList.active));
    return {cancel() {}};
  },
  classList: {
    active: i === 1,
    contains() { return this.active; },
    toggle(_, state) { this.active = state; },
  },
}));
const controls = ['DIV', 'BUTTON'].flatMap(tagName => slides.map((_, i) => ({
  tagName, dataset: {marketSlideTo: String(i)},
  setAttribute(name, value) { this[name] = value; },
  addEventListener(event, callback) { this[event] = callback; },
})));
let tick;
vm.runInNewContext(marketScript, {
  market: {
    querySelector: () => slides[0],
    querySelectorAll: selector => selector === '.lux-market-slide' ? slides : controls,
  },
  document: {addEventListener() {}}, window: {},
  getComputedStyle: slide => ({opacity: slide.classList.active ? '1' : '0'}),
  matchMedia: () => ({matches: false}),
  clearInterval() {},
  setInterval(fn) { tick = fn; },
});
function verifyCurrent(index) {
  slides.forEach(({classList}, i) => assert.equal(classList.active, i === index));
  for (const control of controls) {
    assert.equal(control['aria-pressed'], String(+control.dataset.marketSlideTo === index));
  }
}
const settled = () => new Promise(resolve => setImmediate(resolve));
async function verifySwitches() {
  verifyCurrent(1); // The CMS can mark an existing image active on first load.
  await tick();
  verifyCurrent(2);
  controls[3].keydown({key: 'Enter', preventDefault() {}});
  await settled();
  verifyCurrent(3);
  await tick();
  verifyCurrent(0);
  controls[6].click();
  await settled();
  verifyCurrent(2);

  // A slow image must not change the labels early or interrupt a newer choice.
  let ready;
  slides[1].complete = false;
  slides[1].decode = () => new Promise(resolve => { ready = resolve; });
  controls[5].click();
  assert.equal(slides[1].loading, 'eager');
  verifyCurrent(2);
  controls[4].click();
  await settled();
  verifyCurrent(0);
  ready();
  await settled();
  verifyCurrent(0);
}
verifySwitches().catch(error => { console.error(error); process.exitCode = 1; });
