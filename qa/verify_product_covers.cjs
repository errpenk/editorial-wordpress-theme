const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const source = fs.readFileSync('theme/assets/js/product-covers.js', 'utf8');
assert.doesNotMatch(source, /clip-path|clipPath|\.(?:png|webp|jpe?g)["']|\bfetch\(|\.src\s*=[^=]/i);
const base = '/wp-content/uploads/2031/02/';
const frames = {
  [base + 'fixture.webp']: [600,800,10,20,70,80,72,64,0],
  [base + 'level.webp']: [600,800,10,20,70,80,72,64,-0.75,246],
  [base + 'wide.png']: [900,300,0,0,100,100,88,72,-36],
  [base + 'studio.webp']: [600,800,10,20,70,80,72,64,0,246],
  [base + 'bad-point.webp']: [600,800,10,20,70,80,72,64,0,256],
  [base + 'invalid.webp']: [600,800,50,10,50,90,72,64,0]
};

class Box {
  constructor(pick = false) {
    this.pick = pick;
    this.classList = new Set();
    this.classList.remove = this.classList.delete;
    this.classList.contains = this.classList.has;
  }
  matches(s) { return s === '[data-catalogue-pick]' ? this.pick : this.className === s.slice(1); }
  append(image) { image.parentElement = this; this.childNodes = [image]; }
  querySelector() { return this.childNodes?.find(image => image.classList.contains('lux-subject')); }
  replaceWith(image) { image.parentElement = this.parentElement; }
}
class Image extends Box {
  constructor(src, parent = new Box()) {
    super();
    this.src = src;
    this.isConnected = this.inScope = true;
    this.dataset = {};
    this.style = new Map();
    this.style.setProperty = this.style.set;
    this.style.removeProperty = this.style.delete;
    parent.append(this);
  }
  getAttribute(k) { return this[k]; }
  matches(s) { return this.inScope && s.includes(this.preview ? '.lux-product-image-lightbox' : '.lux-product-frames'); }
  before(box) { box.parentElement = this.parentElement; }
}

let observe, load;
const first = new Image(base + 'fixture-300x400.webp?v=2#x');
const document = {
  baseURI:'https://example.test/', head:{append(){}}, body:new Box(),
  querySelectorAll:() => [first],
  createElement:() => new Box(),
  addEventListener(type, cb) { assert.equal(type, 'load'); load = cb; }
};
class MutationObserver {
  constructor(cb) { observe = cb; }
  observe(root, options) {
    assert.equal(root,document.body);
    assert(options.subtree && options.childList && options.attributeFilter.includes('src'));
  }
}
function boot(data, sides) {
  vm.runInNewContext(source,{URL, document, MutationObserver, HTMLImageElement:Image, btoa,
    CSS:{supports:() => true}, window:{LUXUREAT_COVER_FRAMES:data, LUXUREAT_COVER_SIDES:sides}});
}
boot(undefined);
boot({});
assert.equal(observe,undefined);
assert.equal(first.style.size,0);
boot(frames);
assert.equal(first.style.get('--frame-width'),'min(120.000cqw,80.000cqh)');
assert.equal(first.style.get('--frame-center'),'-40% -50%');
assert.equal(first.style.get('--frame-aspect'),'600/800');
assert.equal(first.src,base + 'fixture-300x400.webp?v=2#x');
assert(first.parentElement.classList.contains('lux-still'));
const update = target => observe([{type:'attributes', target}]);
const level = new Image(base + 'level.webp');
update(level);
assert.equal(level.style.get('--frame-width'),first.style.get('--frame-width'));
assert.equal(level.style.get('--frame-origin'),'40% 50%');
assert.equal(level.style.get('--frame-turn'),'-0.75deg');
assert.equal(level.style.get('--frame-blend'),'multiply');
level.preview = true;
update(level);
assert(!level.parentElement.classList.contains('lux-still'));
assert(!level.style.has('--frame-width'));
assert(level.classList.contains('lux-leveled'));
assert.equal(level.style.get('--frame-turn'),'-0.75deg');
assert(+level.style.get('--frame-fit') < 1 && +level.style.get('--frame-fit') > .98);
level.src = base + 'different.webp';
update(level);
assert.equal(level.style.size,0);
assert(!level.classList.contains('lux-leveled'));
level.src = base + 'wide.png';
update(level);
assert.equal(level.style.size,0);
const studio = new Image(base + 'studio-300x400.webp');
update(studio);
assert.equal(studio.style.get('--frame-blend'), 'multiply');
assert.equal(studio.style.get('--frame-filter'), 'brightness(' + (255 / 246) + ')');
assert.equal(studio.style.get('--frame-width'), first.style.get('--frame-width'));
studio.src = first.src;
update(studio);
assert(!studio.style.has('--frame-blend') && !studio.style.has('--frame-filter'));
const cdn = 'https://cdn.example.test/fetch/' + encodeURIComponent('https://example.test/' + base.slice(1) + 'wide-450x150.png?v=7');
first.complete = true;
first.currentSrc = cdn;
first.naturalWidth = 450;
first.naturalHeight = 150;
load({target:first});
assert.equal(first.style.get('--frame-width'),'min(88.000cqw,96cqh)');
assert.equal(first.style.get('--frame-turn'),'-36deg');
first.complete = false;
first.src = base + 'different.webp';
update(first);
assert.equal(first.style.size,0);
assert(!first.classList.contains('lux-subject'));
assert(!first.parentElement.classList.contains('lux-still'));

const link = new Box(true);
const pick = new Image(cdn,link);
const subtree = {childElementCount:1,querySelectorAll:() => [pick]};
observe([{target:document.body,type:'childList',addedNodes:[subtree],removedNodes:[]}]);
const wrapper = pick.parentElement;
assert.equal(wrapper.className,'lux-pick-photo');
update(pick);
assert.equal(pick.parentElement,wrapper);
pick.src = base + 'fixture.webp';
update(pick);
assert.equal(pick.style.get('--frame-turn'),'0deg');
pick.inScope = false;
update(pick);
assert.equal(pick.parentElement,link);
assert.equal(pick.style.size,0);

for (const path of [base + 'invalid.webp',base + 'bad-point.webp',base + '%ZZ',base.replace('02/', '01/') + 'fixture.webp']) {
  const unknown = new Image(path);
  load({target:unknown});
  assert.equal(unknown.style.size,0);
}
const lazy = new Image('data:image/gif;base64,AAAA');
lazy.dataset.src = base + 'fixture.webp';
update(lazy);
assert(lazy.classList.contains('lux-subject'));
Object.assign(lazy, {complete:true, currentSrc:base + 'fixture-150x150.webp', naturalWidth:150, naturalHeight:150});
load({target:lazy});
assert.equal(lazy.style.size,0);
// Only reviewed attachments receive a shared filter. Verify both styles
// of image reuse, including a zero-angle, white-background photograph.
const definitions = [];
document.createElementNS = (ns, name) => {
  assert.equal(ns,'http://www.w3.org/2000/svg');
  assert.equal(name,'svg');
  return {style:{},setAttribute(){},querySelector(){return {addEventListener(){}};}};
};
document.body.append = svg => definitions.push(svg.innerHTML);
const sideRows = [[20,0,0],[35,.8,-.4],[80,0,0]];
const studioPath = base + 'studio.webp';
const fixture = base + 'fixture.webp';
for (const bad of [false,[],[[1,0,0]],[[1,0,0],[2,5,0],[3,0,0]],
  [[1,0,0],[0,0,0]],[[2,0,0],[3,NaN,0]],[[0,0,0],[1,1,1]],
  [[0,0,0],[5,'x',0],[90,0,0]]]) {
  boot(frames,{[fixture]:bad});
  const invalid = new Image(fixture);
  update(invalid);
  assert(!invalid.style.has('--frame-filter'));
}
assert.equal(definitions.length,0);
boot(frames,{[studioPath]:sideRows});
const profiled = new Image(base + 'studio-300x400.webp');
update(profiled);
assert.equal(definitions.length,1);
assert.match(definitions[0],/feDisplacementMap/);
assert(definitions[0].includes('feFuncR type="linear" slope="' + (255 / 246) + '"'));
assert.equal(profiled.style.get('--frame-filter'),'url(#lux-side-0)');
assert.equal(profiled.style.get('--frame-blend'),'multiply');
profiled.preview = true;
update(profiled);
assert.equal(definitions.length,1);
assert.equal(profiled.style.get('--frame-filter'),'url(#lux-side-0)');
assert.equal(profiled.style.get('--frame-ratio'),'0.75');
assert.equal(profiled.style.get('--frame-turn'),'0deg');
assert(profiled.classList.has('lux-sided'));
profiled.src = base + 'scene.webp';
update(profiled);
assert.equal(profiled.style.size,0);
assert(!profiled.classList.has('lux-sided'));
profiled.preview = false;
profiled.src = studioPath;
update(profiled);
profiled.src = fixture;
update(profiled);
assert(!profiled.style.has('--frame-filter'));
assert.equal(definitions.length,1);
console.log('PASS attachment framing, CDN retries, responsive and lazy images, dynamic tiles, node reuse and cropped or unavailable media.');
