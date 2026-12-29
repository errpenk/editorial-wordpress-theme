const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('theme/assets/js/home-interactions.js', 'utf8');
const script = source.slice(source.indexOf('const fieldGallery ='), source.indexOf('const luxHomeLead ='));

function element() {
  return {
    classList: { add() {}, remove() {} },
    style: { removeProperty(name) { delete this[name]; } },
    setAttribute(name, value) { this[name] = value; },
    getAttribute(name) { return this[name]; },
    addEventListener(name, fn) { this[name] = fn; },
    append(...children) { this.children = children; },
    querySelector() { return this; },
    animate() {}, setPointerCapture() {},
  };
}
const slides = Array.from({length: 5}, (_, i) => ({...element(), alt: 'Photo ' + i}));
slides[1].alt = '';
slides[1]['aria-label'] = 'Film';
const gallery = {...element(), clientWidth: 1000, children: slides, after(el) { this.controls = el; }};
const document = {...element(), documentElement: {lang: 'en'}, createElement: element, querySelector: () => gallery};
const reduced = {...element(), matches: false};
let resize, intersect, frame;
vm.runInNewContext(script, {
  document, matchMedia: () => reduced, getComputedStyle: () => ({columnGap: '100px'}),
  ResizeObserver: class { constructor(fn) { resize = fn; } observe() {} },
  IntersectionObserver: class { constructor(fn) { intersect = fn; } observe() {} },
  requestAnimationFrame(fn) { assert(!frame); frame = fn; return 1; },
});
let time = 0;
const advance = ms => {
  for (let t = 0; t < ms; t += 50) {
    const fn = frame;
    frame = null;
    fn?.(time += 50);
  }
};
const [prev, count, playback, caption, next] = gallery.controls.children;
resize([{contentRect: {width: 500}}]);
assert.equal(count.textContent, '1 / 5');
assert(!frame, 'No animation when offscreen');
intersect([{isIntersecting: true}]);
advance(7500);
assert.equal(caption.textContent, 'Film');
gallery.pointerenter({pointerType: 'mouse', clientX: 500});
const held = slides[1].style.transform;
advance(500);
assert.equal(slides[1].style.transform, held);
assert(!frame, 'No idle animation while hovering');
gallery.pointermove({clientX: 100});
advance(1000);
assert.equal(count.textContent, '1 / 5');
gallery.pointerleave({pointerType: 'mouse'});
assert(frame, 'Leaving resumes playback');

// Reduced motion stays still but keeps every manual control.
reduced.matches = true;
reduced.change();
advance(50);
assert(!frame);
prev.click();
assert.equal(count.textContent, '5 / 5');
next.click();
assert.equal(count.textContent, '1 / 5');
const touch = {pointerId: 7, isPrimary: true, button: 0};
gallery.pointerdown({...touch, clientX: 500});
gallery.pointermove({...touch, clientX: 480});
gallery.lostpointercapture({...touch, target: slides[0]});
gallery.pointermove({...touch, clientX: 180});
document.pointerup(touch);
assert.equal(caption.textContent, 'Film');
assert.equal(slides[1].tabIndex, 0);
assert.equal(slides[0].tabIndex, -1);
assert.equal(playback['aria-label'], 'Play slideshow');
assert(!frame);
