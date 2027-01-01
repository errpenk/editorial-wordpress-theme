const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('theme/assets/js/home-interactions.js', 'utf8');
const marquee = source.slice(source.indexOf('const initExhibitionDeck'), source.indexOf("const initHomeMarquees ="));

// The new exhibition deck moves continuously. Its extra cards fill the seam
// without exposing duplicate links to screen readers or keyboard navigation.
{
  const element = () => ({
    addEventListener(type, fn) { this[type] = fn; },
    setAttribute(name, value) { this[name] = value; },
    matches(selector) { return selector === ':focus-visible' && this.keyboard; },
    focus() { document.activeElement = this; },
  });
  const document = {...element(), activeElement: null, hidden: false};
  const motion = {...element(), matches: false};
  const track = {...element(), clientWidth: 1000, setPointerCapture() {},
    classList: {toggle(name, active) { this[name] = active; }}};
  let resize, intersect, animation, frame, stride = 250.75;
  const copies = [];
  const cards = Array.from({length: 6}, (_, i) => ({
    ...element(),
    getBoundingClientRect: () => ({left: i * stride, width: stride - 3}),
    cloneNode(deep) {
      assert(deep);
      return {...element(), original: i, remove() { copies.splice(copies.indexOf(this), 1); }};
    },
  }));
  const set = {
    parentElement: track,
    querySelectorAll: () => [...cards, ...copies],
    append(...items) { copies.push(...items); },
    animate(frames, options) {
      animation = {
        frames, options, currentTime: 0, playState: 'running',
        play() { this.playState = 'running'; },
        pause() { this.playState = 'paused'; },
        cancel() { this.playState = 'idle'; },
      };
      return animation;
    },
  };
  const [prev, toggle, next] = [element(), element(), element()];
  const controls = {hidden: true, querySelector: key => ({
    '[data-exhibition-prev]': prev, '[data-exhibition-toggle]': toggle, '[data-exhibition-next]': next,
  })[key]};
  const section = {
    ...element(), dataset: {}, matches: selector => selector === 'section.lux-home-exhibitions[data-exhibition-deck]',
    querySelector: key => key === '.lux-exhibition-controls' ? controls : set,
  };
  vm.runInNewContext(marquee + '\ninitHomeMarquee(section); initHomeMarquee(section);', {
    section, document, matchMedia: () => motion, performance: {now: () => 0},
    requestAnimationFrame(fn) { frame = fn; return 1; }, cancelAnimationFrame() { frame = null; },
    ResizeObserver: class { constructor(fn) { resize = fn; } observe() {} },
    IntersectionObserver: class { constructor(fn) { intersect = visible => fn([{isIntersecting:visible}]); } observe() {} },
  });
  const verifyLoop = () => {
    const distance = cards.length * stride;
    const {frames, options} = animation;
    assert.equal(options.iterations, Infinity);
    assert.equal(options.easing, 'linear');
    assert(Math.abs(options.duration * 0.045 - distance) < 0.001, '45 pixels per second at every width');
    assert.deepEqual(Array.from(frames, f => f.transform.replaceAll(' ', '')),
      ['translate3d(0,0,0)', 'translate3d(-' + distance + 'px,0,0)']);
    assert.equal(copies.length, Math.ceil(track.clientWidth / stride), 'One viewport of extra cards');
    assert.equal(track.classList['is-looping'], true);
    copies.forEach((card, i) => {
      assert.equal(card.original, i);
      assert.equal(card['aria-hidden'], 'true');
      assert.equal(card.tabIndex, -1);
    });
  };
  resize();
  verifyLoop();
  assert.equal(controls.hidden, false);
  assert.equal(animation.playState, 'paused');
  intersect(true);
  assert.equal(animation.playState, 'running');
  section.pointerenter?.({pointerType:'mouse'});
  section.focusin({target:next});
  assert.equal(animation.playState, 'running', 'Hover leaves continuous motion intact');
  animation.currentTime = 1250;
  intersect(false);
  assert.equal(animation.playState, 'paused');
  intersect(true);
  assert.equal(animation.currentTime, 1250, 'Continue from the same frame');
  assert.equal(animation.playState, 'running');
  document.hidden = true;
  document.visibilitychange();
  assert.equal(animation.playState, 'paused');
  document.hidden = false;
  document.visibilitychange();
  assert.equal(animation.playState, 'running');
  toggle.click();
  intersect(false);
  intersect(true);
  assert.equal(toggle['aria-pressed'], 'true');
  assert.equal(animation.playState, 'paused');
  toggle.keyboard = true;
  toggle.focus();
  section.focusin({target:toggle});
  toggle.click();
  assert.equal(toggle['aria-pressed'], 'false');
  assert.equal(animation.playState, 'running', 'Explicit Play keeps focus on its button');
  next.keyboard = true;
  next.focus();
  section.focusout({target:toggle, relatedTarget:next});
  section.focusin({target:next});
  assert.equal(animation.playState, 'paused', 'Keyboard focus pauses browsing');
  document.activeElement = null;
  section.focusout({target:next, relatedTarget:null});
  assert.equal(animation.playState, 'running');
  next.click();
  assert.equal(animation.playState, 'paused');
  frame(300);
  assert(Math.abs(animation.currentTime * .045 - stride) < .001);
  assert.equal(animation.playState, 'running', 'Autoplay resumes after a manual step');
  motion.matches = true;
  motion.change();
  assert.equal(toggle.hidden, true);
  assert.equal(animation.playState, 'paused');
  animation.currentTime = 0;
  next.click();
  assert(Math.abs(animation.currentTime * .045 - stride) < .001);
  prev.click();
  assert(Math.abs(animation.currentTime * .045) < .001);
  assert.equal(animation.playState, 'paused', 'Manual navigation respects reduced motion');
  section.keydown({key:'ArrowRight', target:cards[1], preventDefault() {}});
  assert.equal(document.activeElement, cards[2]);
  assert(Math.abs(animation.currentTime * .045 - 2 * stride) < .001, 'Keys reveal the focused card even without :focus-visible');
  cards[2].keyboard = true;
  section.focusin({target:cards[2]});
  assert(Math.abs(animation.currentTime * .045 - 2 * stride) < .001);
  document.activeElement = null;
  section.focusout({target:cards[2], relatedTarget:null});
  motion.matches = false;
  motion.change();
  const old = animation;
  old.currentTime = 2.25 * stride / .045;
  stride = 393;
  track.clientWidth = 390;
  resize();
  assert.equal(old.playState, 'idle', 'The previous animation is cancelled on resize');
  assert(Math.abs(animation.currentTime * .045 / stride - 2.25) < .001, 'Keep the fractional card offset');
  verifyLoop();
  assert.equal(animation.playState, 'running');
  for (const pointerType of ['mouse', 'touch']) {
    const pointer = {pointerType, isPrimary:true, button:0, pointerId:1, clientX:250, clientY:100};
    const before = animation.currentTime;
    track.pointerdown(pointer);
    track.pointermove({...pointer, clientX:100, preventDefault() {}});
    if (pointerType === 'touch') track.lostpointercapture({...pointer, target:cards[0]});
    assert.equal(animation.playState, 'paused');
    assert.notEqual(animation.currentTime, before);
    document.pointerup(pointer);
    assert.equal(animation.playState, 'running');
    let prevented = false;
    track.click({detail:1, preventDefault() { prevented = true; }, stopPropagation() {}});
    assert(prevented, 'Do not open a poster after a drag');
  }
  track.clientWidth = cards.length * stride - 3;
  resize();
  assert.equal(copies.length, 0);
  assert.equal(animation.playState, 'idle');
  assert.equal(controls.hidden, true, 'No animation or controls when all posters fit');
  assert.equal(track.classList['is-looping'], false);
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
