const {readScript} = require('../scripts/js-sources.cjs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const source = readScript('core');
const start = source.indexOf('function luxArrangeFooter()');
const code = source.slice(start, source.indexOf('if (document.readyState', start));
for (const alt of ['Current WordPress mark', '']) {
  const image = {alt, loading: 'lazy', srcset: 'small.png 300w, large.png 900w'};
  const selectors = {':scope > img': {...image}, '.lux-header a.lux-brand[href]': {href: '/en/'}};
  const element = tag => ({
    tagName: tag.toUpperCase(), children: [], querySelector: key => selectors[key],
    get firstElementChild() { return this.children[0]; },
    get childNodes() { return this.children; },
    append(...items) { this.children.push(...items); },
    prepend(item) { this.children.unshift(item); },
    replaceChildren(...items) { this.children = items; },
    replaceWith(item) { this.replacement = item; },
    addEventListener() {}, removeAttribute() {}, setAttribute() {},
  });
  for (const key of ['.lux-footer', '.lux-footer-grid', 'nav', '.lux-footer-brand', '.lux-footer-legal',
    '.lux-footer-social', '.lux-footer-brand-main', '.lux-footer-bottom', '.lux-newsletter:not(.lux-home-inline-newsletter)'])
    selectors[key] = element('div');
  selectors['a[href^="mailto:"]'] = {parentElement: element('div')};
  const grid = selectors['.lux-footer-grid'], classes = new Set();
  grid.before = intro => { grid.band = intro; };
  grid.classList = {contains: key => classes.has(key), add: key => classes.add(key)};
  const story = selectors['.lux-footer-brand-main'];
  story.textContent = 'Current description';
  const footer = {service: 'Help', explore: 'Explore', company: 'Company', legal: 'Legal', profile: 'Profile'};
  const desktop = {matches: true, addEventListener(type, fn) { this.sync = fn; }};
  const document = {...element('document'), createElement: element};
  vm.runInNewContext(code + '\nluxArrangeFooter(); luxArrangeFooter();', {
    document, matchMedia: () => desktop, window: {LUXUREAT_SHARED: {footer}},
  });
  const marks = selectors['.lux-footer-bottom'].children;
  assert.equal(marks.length, 1, 'Repeated initialization must not duplicate the logo');
  assert.equal(marks[0].tagName, alt ? 'A' : 'SPAN');
  assert.equal(marks[0].href, alt ? '/en/' : undefined);
  assert.equal(marks[0].firstElementChild, selectors[':scope > img']);
  assert.deepEqual(marks[0].firstElementChild, image);
  assert.equal(story.replacement.children[1], story, 'Preserve the authored profile in its disclosure');
  assert.equal(grid.band.className, 'lux-directory-intro');
  assert.equal(grid.band.firstElementChild, selectors['.lux-newsletter:not(.lux-home-inline-newsletter)']);
  assert.equal(grid.children.length, 4);
  assert(grid.children.every(node => node.open));
  desktop.matches = false;
  desktop.sync();
  assert(grid.children.every(node => !node.open && node.firstElementChild.tabIndex === 0));
  assert.equal(grid.band.children.at(-1), selectors['.lux-footer-social']);
}
console.log('PASS footer logo reuse, accessible home links, profile and responsive disclosures.');
