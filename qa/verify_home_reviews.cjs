const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('theme/assets/js/home-interactions.js', 'utf8');
const marquee = source.slice(source.indexOf('const initExhibitionDeck'), source.indexOf("const initHomeMarquees ="));

// Only the new exhibition deck should page without cloning the original links.
{
  const element = () => ({
    addEventListener(type, fn) { this[type] = fn; },
    setAttribute(name, value) { this[name] = value; },
  });
  const timers = new Map();
  const tick = delay => {
    const callbacks = [...timers].filter(([, time]) => time === delay);
    assert.equal(callbacks.length, 1);
    const fn = callbacks[0][0];
    timers.delete(fn);
    fn();
  };
  let resize, intersect, stride = 250.75;
  const document = {...element(), activeElement: null};
  const motion = {...element(), matches: false};
  const track = {
    ...element(), scrollLeft: 0, clientWidth: 1000, scrollWidth: 1502,
    scrollTo({left, behavior}) { this.scrollLeft = left; this.behavior = behavior; },
    style: {removeProperty(key) { assert.equal(key, 'scroll-snap-type'); delete this.scrollSnapType; }},
    setPointerCapture() {},
  };
  const cards = Array.from({length: 6}, (_, i) => ({
    getBoundingClientRect: () => ({left: i * stride - track.scrollLeft}),
    focus() { document.activeElement = this; },
  }));
  const set = {parentElement: track, querySelectorAll: () => cards};
  const [prev, toggle, next] = [element(), element(), element()];
  const controls = {hidden: true, querySelector: key => ({
    '[data-exhibition-prev]': prev, '[data-exhibition-toggle]': toggle, '[data-exhibition-next]': next,
  })[key]};
  const section = {
    ...element(), dataset: {}, matches: selector => selector === 'section.lux-home-exhibitions[data-exhibition-deck]',
    querySelector: key => key === '.lux-exhibition-controls' ? controls : set,
    contains: target => !!target,
  };
  vm.runInNewContext(marquee + '\ninitHomeMarquee(section); initHomeMarquee(section);', {
    section, document, matchMedia: () => motion, queueMicrotask: fn => fn(),
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; }, clearTimeout: fn => timers.delete(fn),
    ResizeObserver: class { constructor(fn) { resize = fn; } observe() {} },
    IntersectionObserver: class { constructor(fn) { intersect = visible => fn([{isIntersecting:visible}]); } observe() {} },
  });
  resize();
  assert.equal(controls.hidden, false);
  assert.equal(timers.size, 0);
  intersect(true);
  tick(5500);
  assert.equal(track.scrollLeft, stride);
  assert.equal(track.behavior, 'smooth');
  tick(5500);
  assert.equal(track.scrollLeft, 2 * stride);
  tick(5500);
  assert.equal(track.scrollLeft, 0);
  assert.equal(track.behavior, 'instant');
  section.pointerenter({pointerType:'mouse'});
  prev.click();
  assert.equal(track.scrollLeft, 2 * stride);
  assert.equal(timers.size, 0);
  toggle.click();
  section.pointerleave();
  intersect(false);
  intersect(true);
  assert.equal(toggle['aria-pressed'], 'true');
  assert.equal(timers.size, 0);
  document.activeElement = toggle;
  section.focusin();
  section.pointerenter({pointerType:'mouse'});
  toggle.click();
  assert.equal(toggle['aria-pressed'], 'false');
  assert.equal(timers.size, 0, 'Hover still pauses after explicit Play');
  section.pointerleave();
  tick(5500);
  assert.equal(track.scrollLeft, 0, 'Play resumes on pointer exit with focus still on the button');
  toggle.click();
  toggle.click();
  tick(5500);
  assert.equal(track.scrollLeft, stride, 'Keyboard Play works without moving focus');
  section.keydown({key:'ArrowRight', target:toggle, preventDefault() {}});
  assert.equal(timers.size, 0, 'Manual keyboard browsing pauses again');
  toggle.click();
  toggle.click();
  document.activeElement = next;
  section.focusout();
  section.focusin();
  assert.equal(timers.size, 0, 'Focus on another control pauses the deck');
  document.activeElement = toggle;
  section.focusout();
  section.focusin();
  assert.equal(timers.size, 0, 'Returning focus alone does not resume');
  document.activeElement = null;
  section.focusout();
  document.hidden = true;
  document.visibilitychange();
  assert.equal(timers.size, 0);
  document.hidden = false;
  document.visibilitychange();
  motion.matches = true;
  motion.change();
  assert.equal(toggle.hidden, true);
  assert.equal(timers.size, 0);
  prev.click();
  assert.equal(track.behavior, 'instant');
  motion.matches = false;
  motion.change();
  section.keydown({key:'ArrowRight', target:cards[1], preventDefault() {}});
  assert.equal(document.activeElement, cards[2]);
  assert.equal(timers.size, 0);
  document.activeElement = null;
  section.focusout();
  stride = 393;
  track.clientWidth = 390;
  track.scrollWidth = 2355;
  resize();
  assert.equal(track.scrollLeft, 2 * stride, 'Keep the same leading card after resize');
  track.scrollLeft = 4 * stride;
  track.scroll();
  tick(140);
  tick(5500);
  assert.equal(track.scrollLeft, 5 * stride, 'Continue from the native swipe position');
  next.click();
  const mouse = {pointerType:'mouse', isPrimary:true, button:0, pointerId:1, clientX:250};
  track.pointerdown(mouse);
  track.pointermove({...mouse, clientX:100});
  assert.equal(track.style.scrollSnapType, 'none');
  document.pointerup(mouse);
  assert.equal(track.style.scrollSnapType, undefined);
  assert.equal(track.scrollLeft, stride);
  let prevented = false;
  track.click({detail:1, preventDefault() { prevented = true; }, stopPropagation() {}});
  assert(prevented, 'Do not open a poster after a drag');
  track.clientWidth = track.scrollWidth;
  resize();
  assert.equal(controls.hidden, true);
  assert.equal(timers.size, 0);
}

for (const [lang, reviews] of [['zh-Hans', true], ['en', true], ['en', false]]) {
  const frames = new Map();
  let resize, intersect, toggle, width = 900, nextFrame = 0;
  const advance = now => {
    assert.equal(frames.size, 1, 'Only one loop should be scheduled');
    const [[id, callback]] = frames;
    frames.delete(id);
    callback(now);
  };
  const set = {
    cloneNode: () => ({ setAttribute() {}, querySelectorAll: () => [] }),
    before() {}, after() {}, getBoundingClientRect: () => ({ width }),
    querySelector: () => null, querySelectorAll: () => [{}, {}, {}],
  };
  const element = () => ({
    setAttribute(name, value) { this[name] = value; },
    addEventListener(type, handler) { this[type] = handler; },
    append(button) { toggle = button; },
  });
  const document = { ...element(), documentElement: { lang }, createElement: element, hidden: false };
  const motion = { ...element(), matches: false };
  const section = {
    ...element(), dataset: {}, id: 'verified-reviews', scrollLeft: 0,
    matches: selector => selector === (reviews ? '.lux-home-testimonials' : '.lux-home-exhibitions'),
    querySelector: () => set, classList: { add() {}, toggle() {} },
    after() {}, focus() {}, removeAttribute() {}, scrollIntoView() {},
  };
  vm.runInNewContext(marquee + '\ninitHomeMarquee(section); initHomeMarquee(section);', {
    section, document,
    requestAnimationFrame(fn) { frames.set(nextFrame, fn); return nextFrame++; },
    cancelAnimationFrame(id) { frames.delete(id); },
    matchMedia: () => motion,
    ResizeObserver: class { constructor(fn) { resize = fn; } observe() {} },
    IntersectionObserver: class { constructor(fn) { intersect = fn; } observe() {} },
  });
  resize(); // Initial ResizeObserver delivery before first paint.
  assert.equal(section.scrollLeft, width);
  assert.equal(frames.size, 0, 'No work before entering the viewport');
  intersect([{isIntersecting:true}]);
  intersect([{isIntersecting:true}]);
  advance(100);
  advance(150);
  assert.equal(section.scrollLeft, width + 2);
  intersect([{isIntersecting:true}, {isIntersecting:false}]);
  assert.equal(frames.size, 0);
  intersect([{isIntersecting:true}]);
  advance(9000);
  assert.equal(section.scrollLeft, width + 2, 'No catch-up after returning');
  document.hidden = true;
  document.visibilitychange();
  assert.equal(frames.size, 0);
  motion.matches = true;
  motion.change();
  document.hidden = false;
  document.visibilitychange();
  assert.equal(frames.size, 0, 'Reduced motion stays idle when the tab returns');
  motion.matches = false;
  motion.change();
  advance(12000);
  assert.equal(section.scrollLeft, width + 2);
  motion.matches = true;
  motion.change();
  assert.equal(frames.size, 0);
  motion.matches = false;
  motion.change();
  assert.equal(frames.size, 1);
  if (!reviews) continue;
  assert.equal(toggle['aria-controls'], section.id);
  assert.equal(toggle.textContent, lang === 'en' ? 'View all 3 reviews' : '查看全部 3 条评价');
  section.scrollLeft = 1200;
  toggle.click();
  assert.equal(toggle['aria-expanded'], 'true');
  intersect([{isIntersecting:false}]);
  intersect([{isIntersecting:true}]);
  assert.equal(frames.size, 0);
  assert.equal(toggle.textContent, lang === 'en' ? 'Collapse reviews' : '收起评价');
  width = 600;
  resize();
  section.touchstart({ touches: [{ clientX: 120, clientY: 0 }] });
  section.touchmove({ touches: [{ clientX: 80, clientY: 0 }] });
  assert.equal(section.scrollLeft, 0, 'No scrolling or intercepted gestures in grid mode');
  toggle.click();
  assert.equal(section.scrollLeft, 800, 'Restore the same review after resizing');
  assert.equal(toggle['aria-expanded'], 'false');
  toggle.click();
  toggle.click();
  assert.equal(frames.size, 1);
}

const schedule = source.slice(source.indexOf('const initHomeMarquees ='), source.indexOf("document.addEventListener('lux:exhibitions-ready'"));
const initialized = [];
const watched = new Set();
let deliver;
vm.runInNewContext(schedule, {
  location: {hash: ""},
  document: {querySelectorAll: selector => selector === '.lux-home-exhibitions' ? ['exhibition'] : ['reviews']},
  initHomeMarquee: section => initialized.push(section),
  IntersectionObserver: class {
    constructor(callback, options) {
      assert.equal(options.rootMargin, '1200px 0px');
      deliver = isIntersecting => callback([{target: 'reviews', isIntersecting}], this);
    }
    observe(section) { watched.add(section); }
    unobserve(section) { watched.delete(section); }
  },
});
assert.deepEqual(initialized, ['exhibition']);
deliver(false);
assert.deepEqual(initialized, ['exhibition']);
assert(watched.has('reviews'));
deliver(true);
assert.deepEqual(initialized, ['exhibition', 'reviews']);
assert.equal(watched.size, 0);
