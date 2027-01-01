const {readScript} = require('../scripts/js-sources.cjs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = readScript('products');
const core = readScript('core');
const openMedia = core.slice(core.indexOf('function luxShowMediaDialog('), core.indexOf('function initLuxPartnershipLightbox('));
// Exercise the actual WordPress reader, including the scrollable image
// stack, native collection film, storage-image warmup and fullscreen dialog.
for (const lang of ['en', 'zh']) {
  const handlers = {}, controls = {}, observers = [];
  let image, player, frames, dialog;
  const node = (tagName = 'DIV') => ({
    tagName, dataset:{}, style:{setProperty() {}}, children:[],
    classList:{add(){},remove(){},toggle(){},contains(){return false;}},
    addEventListener(name,fn){this[name]=fn;}, setAttribute(k,v){this[k]=v;}, getAttribute(k){return this[k];},
    hasAttribute(k){return !!this[k];}, removeAttribute(k){delete this[k];}, cloneNode(){return node(tagName);},
    focus(){this.focused=true;}, append(...nodes){this.children.push(...nodes);}, after(item){this.afterNode=item;},
    prepend(){}, insertAdjacentHTML(){}, closest(){return null;}, querySelectorAll(){return [];},
    querySelector(key){return key==='img' ? this.children[0] : controls[key];},
    getBoundingClientRect:()=>({top:50,bottom:120}), scrollHeight:20, clientHeight:20,
    play(){this.playing=true;return Promise.resolve();}, pause(){this.playing=false;}, load(){}
  });
  const button = () => node('BUTTON');
  for (const selector of ['span','.lux-product-prev','.lux-product-next','.lux-product-expand']) controls[selector] = button();
  const cover = {src:'/cover.webp',alt:'First'}, second = {src:'/second.webp',alt:'Second',srcset:'/second.webp 640w'};
  const main = button();
  main.append(cover);
  const rail = node(), thumbs = [cover,second].map(photo=>Object.assign(button(),{parentElement:rail,children:[photo]}));
  const clip = {dataset:{collectionClip:'/film.mp4',cover:'/poster.jpg'}};
  const gallery = {...node(),parentElement:node(),querySelectorAll:()=>thumbs,
    querySelector:key=>({'.lux-product-image':main,'[data-collection-clip]':clip})[key]};
  const body = {...node(),querySelector:key=>key==='.lux-product-gallery' ? gallery : null};
  const page = {...node(),querySelector:key=>key==='.lux-product-body' ? body : null};
  const document = {
    documentElement:{lang},body:{appendChild(){}},
    querySelector:key=>key==='[data-product-page-reader]' ? page : null,
    addEventListener(name,fn){handlers[name]=fn;},
    createElement(tag){
      if (tag!=='dialog') return node(tag.toUpperCase());
      image=node('IMG'); player=node('VIDEO');
      dialog={...node(),showModal(){this.open=true;},querySelector:key=>key==='img'?image:key==='video'?player:button()};
      return dialog;
    }
  };
  vm.runInNewContext(openMedia + source.slice(0,source.indexOf('const luxProductUrl')) +
    source.slice(source.indexOf('function luxBindProductGallery')), {
    document,window:{scrollBy(){}},navigator:{},Image:class {},getComputedStyle:()=>({scrollMarginTop:'15px'}),
    matchMedia:()=>({matches:true}),
    IntersectionObserver:class {constructor(cb){observers.push(cb);} observe(){}},
    ResizeObserver:class {observe(){}}
  });
  handlers.DOMContentLoaded();
  frames=gallery.children[0].children[0];
  const [first,film,last]=frames.children;
  assert.equal(first,main);
  assert.equal(last.children[0],second);
  assert.equal(second.loading,'lazy');
  assert.equal(film.preload,'none');
  assert(!film.playing && film.controls && film.muted && film.playsInline);
  assert.equal(film.src,'/film.mp4');
  assert.equal(controls.span.textContent,'1/3');
  thumbs[0].afterNode.click();
  assert(film.playing);
  assert.equal(controls.span.textContent,'2/3');
  controls['.lux-product-next'].click();
  assert.equal(controls.span.textContent,'3/3');
  observers[1]([{target:film,isIntersecting:false,intersectionRatio:0},{target:last,isIntersecting:true,intersectionRatio:1}]);
  assert(!film.playing);
  controls['.lux-product-prev'].click();
  assert.equal(controls.span.textContent,'2/3');
  thumbs[1].click();
  assert.equal(controls.span.textContent,'3/3');
  assert.equal(main.children[0].src,'/cover.webp');
  page.click({target:{closest:()=>last}});
  assert(dialog.open && dialog.focused && dialog.autofocus);
  assert.equal(image.src,second.src);
  assert.equal(image.alt,second.alt);
  const video={dataset:{luxPoster:'/still.webp'},querySelector:()=>({dataset:{src:'/clip.mp4'}}),getAttribute:()=> 'Clip'};
  page.click({target:{closest:()=>({querySelector:key=>key==='video'?video:null})}});
  assert(image.hidden && !player.hidden && player.playing && player.src==='/clip.mp4' && player.poster==='/still.webp');
  dialog.close();
  assert(!player.playing && !player.src);
  const hidden = {closest:()=>node(),loading:'lazy'};
  const storage = {isConnected:true,querySelector:()=>main,querySelectorAll:()=>[hidden]};
  observers[0]([{target:storage,isIntersecting:true}],{unobserve(){}});
  assert.equal(hidden.loading,'eager');
  assert.equal(hidden.fetchPriority,'low');
}
console.log('PASS native product pages switch images, play and stop the optional film, and open the current media without a catalogue request.');

// Detail galleries share arrow, swipe and keyboard state with their thumbnail rail.
(async () => {
  const element = () => ({
    classList: {add() {}, contains() { return this.active; }, toggle(name, active) { this.active = active; }},
    addEventListener(name, fn) { this[name] = fn; },
    setAttribute(name, value) { this[name] = value; }, focus() { this.focused = true; }
  });
  const thumbs = Array.from({length: 4}, element);
  let resolve;
  const slow = {complete: false, decode: () => new Promise(done => { resolve = done; })};
  const slides = thumbs.map((_, i) => ({...element(), querySelector: () => i === 1 ? slow : {complete: true}}));
  slides[0].classList.active = true;
  const next = element(), prev = element(), count = {};
  const nav = {querySelector: key => ({span: count, '.lux-product-prev': prev, '.lux-product-next': next})[key]};
  const gallery = {
    ...element(), isConnected: true,
    querySelectorAll: key => key === '[data-storage-index]' ? thumbs : slides,
    querySelector: key => key === '.lux-product-storage-thumbs' ? {before(node) { assert.equal(node, nav); }} : null
  };
  vm.runInNewContext(source.slice(source.indexOf('function luxImageButton'), source.indexOf('function luxProductGalleryControls')) +
    '\nluxProductStorageControls(gallery, "zh");', {gallery, document: {createElement: () => nav}});
  assert.equal(count.textContent, '1/4');
  assert.match(nav.innerHTML, /上一张/);
  prev.click();
  assert.equal(count.textContent, '4/4');
  next.click();
  const pending = next.click();
  assert.equal(count.textContent, '1/4');
  next.click();
  resolve();
  await pending;
  assert.equal(count.textContent, '3/4', 'A delayed image must not supersede a later click');
  assert.equal(thumbs[2]['aria-pressed'], 'true');
  gallery.keydown({key: 'ArrowRight', preventDefault() {}, target: thumbs[2]});
  assert(thumbs[3].focused && slides[3].classList.active);
  gallery.touchstart({touches: [{clientX: 120, clientY: 0}]});
  gallery.touchend({touches: [], changedTouches: [{clientX: 24, clientY: 5}]});
  assert.equal(count.textContent, '1/4');
  thumbs[3].click();
  assert.equal(count.textContent, '4/4');
  assert.equal(slides.filter(s => s.classList.active).length, 1);
})().catch(error => { console.error(error); process.exitCode = 1; });
