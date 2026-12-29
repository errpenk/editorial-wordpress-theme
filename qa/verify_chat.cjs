const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = fs.readFileSync('theme/assets/js/chat.js', 'utf8');

// Keep the embed inert. Only the test can complete a script load or start a frame.
function element(tagName) {
  const children = [], events = {}, classes = new Set(), values = new Map();
  return {
    tagName: tagName.toUpperCase(), children,
    append(...nodes) { children.push(...nodes); },
    appendChild(node) { children.push(node); return node; },
    setAttribute() {}, removeAttribute() {}, focus() {},
    addEventListener(type, fn) { (events[type] ||= []).push(fn); },
    emit(type) { for (const fn of events[type] || []) fn(); },
    classList: {
      toggle(name, on) { if (on) classes.add(name); else classes.delete(name); },
      contains: name => classes.has(name),
    },
    style: {
      setProperty(key, value, priority) { values.set(key, {value, priority}); },
      getPropertyValue: key => values.get(key)?.value || '',
      getPropertyPriority: key => values.get(key)?.priority || '',
    },
  };
}
function fixture() {
  const head = element('head');
  return {head, body: element('body'), documentElement: {lang: 'en'}, createElement: element,
    getElementById: id => head.children.find(node => node.id === id)};
}
for (const mode of ['same-origin', 'cross-origin', 'blocked']) {
  const document = fixture(), content = fixture(), frame = element('iframe');
  frame.parentElement = Object.assign(element('div'), {id: 'max-widget'});
  let reads = 0;
  Object.defineProperty(frame, 'contentDocument', {get() {
    reads++;
    if (mode === 'blocked') throw Error('Frame access denied');
    return mode === 'same-origin' ? content : null;
  }});
  const credit = Object.assign(element('iframe'), {parentElement: {id: 'branding-widget'}, offsetHeight: 20});
  document.querySelector = selector => selector === '#branding-widget > iframe' ? credit : null;
  document.querySelectorAll = selector => [frame, credit].filter(f => selector.includes('#' + f.parentElement.id));
  const queue = [];
  const paint = () => queue.splice(0).forEach(fn => fn());
  const ctx = {
    document, innerWidth: 1280, innerHeight: 900, addEventListener() {},
    requestAnimationFrame: fn => queue.push(fn), getComputedStyle: () => ({visibility: 'visible'}),
    setTimeout() {}, clearTimeout() {}, MutationObserver: class { observe() {} },
  };
  ctx.LUXUREAT_SHARED = {copy:{'chat-widget':'0123456789abcdef01234567/example12'}};
  ctx.window = ctx;
  vm.runInNewContext(source, ctx);
  const trigger = document.body.children.find(node => node.className.includes('lux-chat-trigger'));
  const scripts = document.head.children;
  assert.equal(scripts.length, 0, 'No third-party load before a click');
  assert.equal(ctx.Tawk_API, undefined);
  trigger.emit('click');
  trigger.emit('click');
  assert.equal(scripts.length, 1, 'Multiple clicks share the pending load');
  assert.match(scripts[0].src, /^https:\/\/embed\.tawk\.to\//);
  const api = ctx.Tawk_API;
  let opened = 0;
  api.maximize = () => { opened++; api.onChatMaximized(); };
  api.hideWidget = () => api.onChatHidden();
  api.onLoad();
  paint();
  assert.equal(opened, 1);
  assert.equal(frame.style.getPropertyValue('border-radius'), '0px');
  assert.equal(credit.style.getPropertyValue('width'), frame.style.getPropertyValue('width'));
  assert(reads > 0, 'The widget should attempt to access the frame');
  const firstStyle = content.getElementById('luxureat-widget-theme');
  if (mode === 'same-origin') assert.match(firstStyle?.textContent || '', /\.tawk-home-view\b/);
  assert(document.body.classList.contains('lux-chat-open'));
  api.onChatMinimized();
  assert(!document.body.classList.contains('lux-chat-open'));
  trigger.emit('click');
  paint();
  assert.equal(opened, 2, mode);
  assert.equal(scripts.length, 1, 'Reopening reuses the loaded widget');
  if (mode === 'same-origin') {
    assert.deepEqual(content.head.children, [firstStyle]);
    content.head.children.length = 0;
    ctx.innerWidth = 390;
    ctx.visualViewport = {scale: 1, height: 510, offsetTop: 0};
    frame.emit('load');
    paint();
    assert.match(content.getElementById('luxureat-widget-theme')?.textContent || '', /\.tawk-home-view\b/);
    assert.equal(frame.style.getPropertyValue('height'), '490px', 'Leave room for the keyboard and attribution');
  } else assert.equal(content.head.children.length, 0);
}
console.log('PASS on-demand chat, single load, reopening, isolated frames and one shared widget style.');
