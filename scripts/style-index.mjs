import {createHash} from 'node:crypto';
import {crc32} from 'node:zlib';
import postcss from 'postcss';

// Positive selector anchors only. A route also opts into the components
// inserted by its scripts (readers, carousels, filters and dialogs). The
// markup can enable any additional group when WordPress reuses a component.
const groups = [
  ['index', 'home- #selected-products #china-partnership market-feature market-card topic-preview-'],
  ['certification', 'cert- certification- #responsible-trade #quality-system #certification-system'],
  ['product product-detail', 'product- caviar- recipe-product-link'],
  ['product', 'product-count product-card-description product-registration-line caviar-search caviar-empty products-main product-catalog product-filter product-browser catalogue-picks collection- sort- #product-catalogue #product-filters #lux-catalogue-filters [data-lux-caviar-controls'],
  ['product-detail', 'product-after-purchase product-body product-detail product-frames product-gallery product-hero product-nutrition product-page-share product-thumb product-video-notes product-panel product-info product-stack product-storage product-downloads product-summary product-specs product-formats product-showcase product-recent product-purchase product-overview product-tools product-view-tools product-stage product-story product-jumps product-videos [data-product-page-reader'],
  ['product-detail our-vision', 'product-faq'],
  ['blog blog-detail', 'academy-'],
  ['blog', 'academy-anchors academy-card academy-empty academy-hero academy-intro academy-latest academy-layout academy-news-hero academy-search academy-shell academy-sidebar academy-topics blog-'],
  ['recipe recipe-detail', 'recipe-'],
  ['recipe', 'recipe-anchor recipe-jump-nav recipe-library recipe-theme recipe-topic olive-recipe- course-card main-course-card #italian-flavor-recipes'],
  ['about-us', 'about- journal-season brand-promise- product-characteristics #mission-objectives #lux-about-section- #featured'],
  ['contact', 'contact- footprint- #global-footprint'],
  ['contact cooperation', 'contact-form contact-select contact-field contact-feedback contact-honeypot contact-choice'],
  ['cooperation', 'gifting- channel- importer- collab- partnership-case quote- partner-card gift- #private-label #inquiry #business-partnership #core-services'],
  ['brand gallery index', 'event- latest-event'],
  ['brand gallery', 'recent-event past-event event-reader- event-gallery-'],
  ['brand', 'exhibition- amap- map-popover map-reset osm- .leaflet-'],
  ['brand brand-detail gallery', 'brand-news- news-'],
  ['gallery', 'gallery-'],
  ['our-vision', 'vision-'],
  ['new', 'new-'],
  ['china-market-insights', 'market-insights- market-data- city- #market-overview #market-judgement #cities'],
  ['import-export-services', 'import-export- import-service service-bento faq- flip- why-'],
  ['contact cooperation about-us blog brand gallery our-vision certification china-market-insights import-export-services recipe new product', 'page-top-hero page-hero-content page-hero-meta page-hero-scroll'],
  ['blog-detail brand-detail recipe-detail', 'article-page [data-text-kind [data-text-entry'],
  ['blog blog-detail brand brand-detail recipe recipe-detail gallery new about-us', 'reader-archive reader-layout reader-meta reader-aside reader-table reader-pagination reader-panel reader-pull reader-section reader-toc reader-related reader-cover reader-loading reader-content reader-back reader-close academy-reader']
];

// These can occur independently of the similarly named page or be
// inserted after first paint. Never use them to exclude a declaration.
const shared = /^(?:contact-action|product-wechat|about-(?:program-media|lightbox)|cert-award-dialog|gallery-(?:dialog|viewer)|event-carousel-controls|home-bg)/;
// Each group uses a single positive bit in both JavaScript and PHP.
if (groups.length > 30) throw Error('Too many CSS feature groups');
const routes = {}, tokens = {};
const sections = 1 << groups.length;
for (const [i, [pages, names]] of groups.entries()) {
  for (const route of pages.split(' ')) routes[route] = (routes[route] || 0) | (1 << i);
  for (const name of names.split(' ')) {
    const prefix = /^[a-z]/.test(name) ? '.lux-' + name : name;
    if (tokens[prefix]) throw Error('Duplicate CSS prefix: ' + prefix);
    tokens[prefix] = 1 << i;
  }
}

const anchors = Object.keys(tokens).sort((a, b) => b.length - a.length);
function maskFor(selector, markup) {
  const start = selector.replace(/^(?:(?:html[^ ]*|body)\s+)*(?:body(?=\.)|main(?=\[|\.))?/, '')
    .replace(/^main:has\(>\s*(?=\.lux-(?:contact|gifting)-hero\))/, '');
  if (start.startsWith('.lux-') && shared.test(start.slice(5))) return 0;
  const anchor = anchors.find(name => start.startsWith(name));
  if (!anchor) return 0;
  // Match actual class names, IDs and data attributes, never URL fragments
  // or similarly named shared components (e.g. recipe-product-link).
  const token = start.slice(1).match(/^[\w-]+/)[0];
  markup[token] = (markup[token] || 0) | tokens[anchor];
  return tokens[anchor];
}

// Only mark whole rules. Mixed lists with a shared selector stay intact,
// as do nested rules, keyframes and the order of the cascade layers.
function ranges(css, markup) {
  const spans = [];
  let cursor = 0, byte = 0;
  function offset(position) {
    byte += Buffer.byteLength(css.slice(cursor, position));
    cursor = position;
    return byte;
  }
  function visit(node) {
    let mask = 0;
    if (node.type === 'rule') {
      for (const selector of node.selectors) {
        const flag = maskFor(selector, markup);
        if (!flag) return;
        mask |= flag;
      }
    } else if (node.type === 'atrule' && node.nodes) {
      if (node.name === 'layer' && node.params === 'lux-spacing.sections') mask = sections;
      else if (['media', 'supports', 'layer'].includes(node.name)) node.nodes.forEach(visit);
    }
    if (!mask) return;
    const start = offset(node.source.start.offset), end = offset(node.source.end.offset);
    const previous = spans.at(-1);
    if (previous && previous[1] === start && previous[2] === mask) previous[1] = end;
    else spans.push([start, end, mask]);
  }
  postcss.parse(css).nodes.forEach(visit);
  return {checksum: crc32(css).toString(16).padStart(8, '0'), spans};
}

export function styleIndex(read, write) {
  const files = {}, markup = {};
  for (const name of ['integration', 'buttons', 'reader-share', 'market-services', 'product-compare']) {
    files[name] = ranges(read((name === 'integration' ? '' : 'assets/css/') + name + '.css'), markup);
  }
  // Keep the full sheets for the JS fallbacks. Only publish the common
  // detail variants, without duplicating whole page bundles per language.
  for (const [route, name] of [
    ['blog-detail', 'reader-share'],
    ['product-detail', 'reader-share'],
    ['product-detail', 'product-compare']
  ]) {
    const file = files[name];
    const css = Buffer.from(read('assets/css/' + name + '.css'));
    const parts = [];
    let cursor = 0;
    for (const [start, end, flags] of file.spans) {
      if (routes[route] & flags) continue;
      parts.push(css.subarray(cursor, start));
      cursor = end;
    }
    const selected = Buffer.concat([...parts, css.subarray(cursor)]);
    const version = createHash('sha256').update(selected).digest('hex').slice(0, 12);
    const variant = route + '-' + name;
    (file.cache ??= {})[version] = variant;
    write('assets/css/' + variant + '.css', selected);
  }
  // Empty WordPress mounts acquire their children only when scripts run.
  // Include all styles that their templates can introduce.
  const library = tokens['.lux-recipe-library'];
  markup['data-academy-list'] = routes.blog;
  markup['data-recipe-library-app'] = routes.recipe;
  markup['data-exhibition-map'] = tokens['.lux-exhibition-'];
  markup['data-gallery-filters'] = tokens['.lux-gallery-'];
  markup['data-caviar-grid'] = routes.product;
  for (const [name] of read('assets/css/rituals.css').matchAll(/lux-(?:recipe-(?:library|theme|jump-nav)|olive-recipe-)[\w-]*/g)) {
    markup[name] = (markup[name] || 0) | library;
  }
  return JSON.stringify({routes, sections, markup, files, optional: {rituals: library}});
}
