const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('theme/assets/js/welcome.js', 'utf8');
const code = source.slice(source.indexOf('function luxFirstVisit()'), source.indexOf('function luxWelcomeContact'));
const origin = 'https://example.test';
function tab(blocked = false) {
  const values = new Map();
  return (type = 'navigate', referrer = '') => vm.runInNewContext(code + '\nluxFirstVisit()', {
    document: {referrer}, location: {origin}, performance: {getEntriesByType: () => [{type}]},
    sessionStorage: {
      getItem(key) { if (blocked) throw Error('Disabled'); return values.get(key); },
      setItem(key, value) { values.set(key, value); }
    }
  });
}
const visit = tab();
assert.equal(visit(), true);
assert.equal(visit('reload'), false);
assert.equal(visit('navigate', origin + '/'), false);
assert.equal(visit(), false);
assert.equal(tab()(), true);
for (const blocked of [true, false]) {
  assert.equal(tab(blocked)('reload'), false);
  assert.equal(tab(blocked)('back_forward'), false);
  assert.equal(tab(blocked)('navigate', origin + '/page/'), false);
  assert.equal(tab(blocked)('navigate', 'https://other.test/'), true);
}
const active = vm.runInNewContext(code + '\nluxWelcomeActive');
const dates = {start: '2030-12-01T00:00:00+08:00', end: '2031-01-03T00:00:00+08:00'};
const start = Date.parse('2030-11-30T16:00:00Z'), end = Date.parse('2031-01-02T16:00:00Z');
assert.equal(active(dates, start - 1), false);
assert.equal(active(dates, start), true);
assert.equal(active(dates, end - 1), true);
assert.equal(active(dates, end), false);
assert.equal(active({}, start), false);
console.log('PASS welcome time zone, cutoff, first visit, reload, history, internal links and blocked storage.');

// Use only the native modal path. Like a browser, queue close separately from the click.
function journey({campaign=true, visited=false, hash='', search='', now=start, support='native',
  mobile=false, valid=true, lang='zh', lateHash='', readyState='loading',
  scrollY=0, otherDialog=false, productHero=false, head=false, moved=false} = {}) {
  const shared = {welcomeHtml:campaign ? 'fixture' : '', purchaseGuide:{photo:{src:'/product.webp'}}};
  const location = {origin,hash,search};
  const slot = Object.assign(new EventTarget(), {matches:mobile});
  const window = Object.assign(new EventTarget(), {LUXUREAT_SHARED:shared,scrollY,luxAfterProductHero:productHero});
  const node = () => Object.assign(new EventTarget(), {
    children:[], attrs:{}, dataset:{},
    append(...children) { this.children.push(...children); this.childElementCount = this.children.length; },
    setAttribute(k,v) { this.attrs[k] = v; }, remove() { this.removed = true; }
  });
  const body = node();
  class HTMLDialogElement extends EventTarget {
    showModal() { this.open = true; this.shown = (this.shown || 0) + 1; }
    focus(options) { this.focused = this.open && options.preventScroll; }
    close() { this.open = false; }
  }
  if (support !== 'none') window.HTMLDialogElement = HTMLDialogElement;
  if (support === 'partial') delete HTMLDialogElement.prototype.showModal;
  const dialog = Object.assign(new HTMLDialogElement(), node());
  const close = node();
  const image = Object.assign(node(), {dataset:{welcomeMobile:'/mobile.webp'}, srcset:'/test.jpg 800w'});
  const copy = node(), email = {}, label = {}, submit = node();
  const form = Object.assign(node(), {
    cloneNode() {return this;}, reset() {this.resetCalled = true;},
    querySelector(k) {return k === 'label' ? label : k.startsWith('input') ? email : k.startsWith('button') ? submit : {};}
  });
  const social = Object.assign(node(), {
    textContent:'WeChat', dataset:{footerModal:'wechat'}, cloneNode() {return this;}, querySelector(){return {};},
    replaceChildren(img) {this.icon = img;}
  });
  const card = Object.assign(node(), {
    dataset:dates, querySelector(k) {
      return k === 'img[src]' ? image : k === '.lux-welcome-copy' ? copy : {textContent:'Test campaign'};
    }, querySelectorAll:k => k === 'a[href]' ? (valid ? [{},{}] : []) : [submit,social]
  });
  const document = Object.assign(new EventTarget(), {
    readyState, body, documentElement:{lang}, referrer:'',
    querySelector(k) {
      if (k === 'dialog[open]') return otherDialog;
      if (k.includes('[data-newsletter-form]')) return form;
      if (k.includes('wechat.svg')) return {closest:()=>social};
    },
    createElement(tag) {
      if (tag === 'template') return {content:{querySelector:()=>card}};
      if (tag === 'button') return close;
      if (tag === 'dialog') return dialog;
      assert.equal(tag,'div');
      return node();
    }
  });
  const classes = new Set();
  if (head) {
    document.body = null;
    document.documentElement.classList = {add:c=>classes.add(c),remove:c=>classes.delete(c)};
    Object.defineProperty(window, 'scrollY', {get() { throw Error('Head path should not force layout'); }});
  }
  let timer, offers=0;
  document.addEventListener('lux:purchase-ready', () => offers++);
  vm.runInNewContext(source, {
    document, location, window, matchMedia:()=>slot, CustomEvent:class extends Event {},
    performance:{getEntriesByType:()=>[{type:'navigate'}]},
    sessionStorage:{getItem:()=>visited,setItem(){}},
    Date:{now:()=>now,parse:Date.parse},
    setTimeout(cb) {timer=cb;return 1;}, clearTimeout() {timer=null;}
  });
  if (readyState==='loading') {
    assert.equal(body.children.length,0);
    if (head) {
      if (!visited && valid && now===start) assert(classes.has('lux-welcome-pending'));
      document.body=body;
      if (moved) window.dispatchEvent(new Event('scroll'));
    }
    if (lateHash) location.hash=lateHash;
    document.readyState='interactive';
    document.dispatchEvent(new Event('readystatechange'));
  }
  assert(!classes.has('lux-welcome-pending'));
  const shown=body.children.length;
  if (shown) for (const control of [submit,social]) {
    assert.equal(!!control.disabled,readyState==='loading');
    assert.equal('welcomePending' in control.dataset,readyState==='loading');
    // Simulate core.js enabling contact actions after attaching delegated listeners.
    control.disabled=false;
    delete control.dataset.welcomePending;
  }
  document.readyState='complete';
  document.dispatchEvent(new Event('readystatechange'));
  assert.equal(body.children.length,shown,'Run once when the document becomes interactive');
  function noPurchase() {
    assert.equal(shared.openPurchase,undefined);
    assert.equal(offers,0);
  }
  noPurchase();
  return {body,dialog,close,card,image,slot,window,copy,email,label,form,social,
    expire(){now=end;timer();},
    finish(){
      assert.equal(dialog.open,false);
      dialog.dispatchEvent(new Event('close'));
      assert(dialog.removed);
      assert.equal(timer,null);
      noPurchase();
    }};
}

assert.equal(journey({head:true}).dialog.shown,1);
for (const options of [{head:true,moved:true},{head:true,lateHash:'#event'},{head:true,visited:true},{head:true,now:end},{visited:true},{campaign:false},{hash:'#contact'},{lateHash:'#event'},
  ...['article','recipe','product','event','news','reader'].map(name=>({search:'?lang=en&'+name+'=test'})),
  {now:end},{now:start-1},{valid:false},{scrollY:10},{otherDialog:true},{support:'none'},{support:'partial'}]) {
  const skipped = journey(options);
  assert.equal(skipped.body.children.length,0);
  assert(!skipped.dialog.shown);
  assert.equal(skipped.image.loading,undefined);
}
console.log('PASS skipped campaigns, deep links, missing native dialog support and omitted artwork.');

for (const lang of ['zh','en']) for (const [i,action] of ['button','backdrop','escape','wechat','expiry','pagehide'].entries()) {
  const flow = journey({lang,readyState:['loading','interactive','complete'][i%3],search:'?utm_source=sample'});
  const {dialog,close,card}=flow;
  assert.equal(flow.body.children.length,1);
  assert.equal(flow.body.children[0],dialog);
  assert.equal(dialog.shown,1);
  assert(dialog.focused, 'The welcome opens on the panel without highlighting Close');
  assert.equal(dialog.open,true);
  assert.equal(dialog.className,'lux-welcome');
  assert.equal(dialog.attrs['aria-labelledby'],'lux-welcome-title');
  assert(dialog.children.includes(card) && dialog.children.includes(close));
  assert.equal(close.type,'button');
  assert.equal(close.attrs['aria-label'],lang==='en'?'Close':'关闭');
  assert.equal(flow.copy.children[0],flow.form);
  assert(flow.form.resetCalled);
  assert.equal(flow.label.htmlFor,flow.email.id);
  assert.equal(flow.email.id,'lux-welcome-email');
  assert.equal(flow.copy.children[1].children[0],flow.social);
  if (action==='expiry') flow.expire();
  if (action==='pagehide') flow.window.dispatchEvent(new Event('pagehide'));
  if (action==='button') close.dispatchEvent(new Event('click'));
  if (action==='backdrop') dialog.dispatchEvent(new Event('click'));
  if (action==='wechat') flow.social.dispatchEvent(new Event('click'));
  if (action==='escape') dialog.close();
  flow.finish();
}
console.log('PASS native first-visit modal, localized controls, newsletter, WeChat, history and expiry without purchase.');

assert.equal(journey({mobile:true,productHero:true}).image.fetchPriority,'auto');
const phone = journey({mobile:true});
assert.equal(phone.image.loading,'eager');
assert.equal(phone.image.fetchPriority,'high');
assert.equal(phone.image.srcset,'/mobile.webp');
phone.slot.matches=false;
phone.slot.dispatchEvent(new Event('change'));
assert.equal(phone.image.srcset,'/test.jpg 800w');
phone.slot.matches=true;
phone.slot.dispatchEvent(new Event('change'));
assert.equal(phone.image.srcset,'/mobile.webp');
phone.image.dispatchEvent(new Event('error'));
phone.slot.dispatchEvent(new Event('change'));
assert.equal(phone.image.srcset,'/test.jpg 800w');
const ended = journey();
ended.expire();
ended.finish();
ended.slot.matches=true;
ended.slot.dispatchEvent(new Event('change'));
assert.equal(ended.image.srcset,'/test.jpg 800w');
console.log('PASS modal mobile media, rotation, fallback and listener cleanup.');

for (const lang of ['en', 'zh']) for (const route of ['index', 'product', 'blog']) {
  const page = fs.readFileSync(`theme/pages/${lang}/${route}.php`, 'utf8');
  const start = page.indexOf('luxureat_shared_head();');
  if (route !== 'index') {
    const hint = page.indexOf('luxureat_page_image_hint();');
    assert(hint > 0 && hint < start, 'List hero precedes shared assets');
    if (route === 'blog') {
      const prep = page.indexOf('luxureat_prepare_blog_styles();');
      assert(prep > 0 && prep < hint, 'Keep the blog hero at its existing priority');
    }
  }
  assert(start > 0 && start < page.indexOf('<!-- lux:fonts:start -->'), 'Keep shared metadata ahead of stylesheets on ' + lang + '/' + route);
}
