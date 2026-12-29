const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const core = fs.readFileSync("theme/assets/js/core.js", "utf8");
const source = core.slice(core.indexOf("const initLuxIconMotion ="), core.indexOf("const initLuxScrollReveal ="));
const icon = () => ({
  nodeType: 1, isConnected: true, matches: () => true, querySelectorAll: () => [],
  classList: Object.assign(new Set(), {remove(name) { this.delete(name); }}),
});
const first = icon(), inserted = icon();
inserted.dataset = {citySymbol:"test"};
const listeners = {};
const card = {addEventListener(type, fn) { listeners[type] = fn; }, querySelector: () => inserted};
const targets = new Set(), pending = new Set();
const reduced = {matches: false, addEventListener(event, callback) { this.change = callback; }};
let intersect, mutate;
const context = {
  window: {IntersectionObserver: true}, matchMedia: () => reduced,
  document: {body:{}, querySelector: () => ({offsetHeight:64}),
    querySelectorAll: selector => selector === "#cities .lux-ms-card" ? [card] : [first]},
  IntersectionObserver: class {
    constructor(callback, options) {
      intersect = callback;
      assert.equal(options.rootMargin, "-64px 0px 0px");
      assert(options.threshold.includes(0) && options.threshold.includes(.05) && options.threshold.includes(.6));
    }
    observe(target) { targets.add(target); }
    unobserve(target) { targets.delete(target); }
    disconnect() { targets.clear(); }
  },
  MutationObserver: class {
    constructor(callback) { mutate = callback; }
    observe() {}
    disconnect() {}
  },
  setTimeout(callback) { pending.add(callback); return callback; },
  clearTimeout(callback) { pending.delete(callback); },
};
vm.runInNewContext(source + "\ninitLuxIconMotion();", context);
const move = (target, fraction) => intersect([{target, isIntersecting: fraction > 0, intersectionRatio: fraction}]);
const playing = target => target.classList.has("is-icon-playing");
assert(targets.has(first));
move(first, .1);
assert(!playing(first));
move(first, .8);
assert(playing(first));
pending.forEach(callback => callback());
assert(!playing(first), "A resting icon must be free for another hover.");
move(first, .2);
move(first, 1);
assert(!playing(first), "Crossing the threshold repeatedly without a full exit must not loop.");
move(first, 0);
move(first, 1);
assert(playing(first), "Every return into view plays the icon again.");
const panel = {nodeType:1, isConnected:true, matches:() => false, querySelectorAll:() => [inserted]};
mutate([{addedNodes:[panel], removedNodes:[]}]);
assert(targets.has(inserted));
move(inserted, 1);
assert(playing(inserted) && pending.size === 2);
for (let visit = 0; visit < 3; visit++) {
  intersect([{target:inserted, isIntersecting:true, intersectionRatio:0}]);
  assert(!playing(inserted) && inserted.classList.has("is-icon-away"));
  move(inserted, .8);
  assert(playing(inserted) && !inserted.classList.has("is-icon-away"));
}
pending.forEach(callback => callback());
listeners.pointerenter({type:"pointerenter", pointerType:"touch"});
assert(!playing(inserted));
listeners.pointerenter({type:"pointerenter", pointerType:"mouse"});
listeners.focusin({type:"focusin"});
assert(playing(inserted) && pending.size === 1);
move(first, 0);
move(first, 1);
panel.isConnected = inserted.isConnected = false;
mutate([{addedNodes:[], removedNodes:[panel]}]);
assert(!targets.has(inserted) && !playing(inserted) && pending.size === 1);
reduced.matches = true;
reduced.change();
move(first, 1);
assert(!playing(first) && targets.size === 0 && pending.size === 0);
reduced.matches = false;
reduced.change();
move(first, 1);
assert(playing(first));
console.log("PASS repeatable icon motion, dynamic panels, cleanup and reduced motion.");
