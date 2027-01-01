import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import {minify} from 'terser';

// Only drop selectors anchored to a different page. Shared dialogs, menus,
// readers and JS states remain available even if absent from the initial HTML.
const page = /^(?:academy|vision|about|certification|contact|cooperation|market-services|import-export|market-insights|gallery|recipe|product|brand|news|new|blog|journal)-page\b/;
const component = /^(?:gallery-|cert-|caviar-|about-(?:story|carousel|content|lightbox)|ms-|catalogue-|vision-|new-arrivals-|brand-news-|recent-events-|journal-season-|academy-|product-(?!wechat)|products-|recipe-|olive-recipe-|event-reader-|contact-|collab-|importer-|footprint-|channel-|exhibition-map|amap-|map-popover|partnership-case|blog-|collection-)/;
const archive = /^reader-(?:archive|related|layout|meta|aside|table|pagination)/;
// The home photo also uses about-program-media, and the masthead inserts
// contact-action at runtime. Keep those, the page intro and all shared states.
const outsideHome = [
  page, component, archive,
  /^(?:article-page|wp-page-|page-top-hero|page-hero-(?:content|scroll|meta)|new-hero|brand-promise-)/,
  /^(?:news-(?:card|center|feature|grid)|recent-events|past-events|about-(?:vr|image-button|section-divider|title-brand|program(?!-media)))/,
  /^(?:quote-|map-reset|osm-|partner-card|partnership-cases|gift-(?:grid|nav|catalogue-section)|sort-|(?:main-)?course-card)/
];
function keepHomeSelector(selector) {
  if (/^#(?:private-label|inquiry|mission-objectives|consumer-needs|global-footprint|core-services|product-catalogue|featured|luxureat-china|responsible-trade|certification-system|italian-flavor-recipes|lux-about-section-\d+|business-partnership)(?![\w-])/.test(selector)) return false;
  if (/^(?:\.leaflet-|main:has\(>\s*\.lux-(?:contact|gifting)-hero\)|body:has\(\.lux-about-story\))/.test(selector)) return false;
  if (/^(?:main(?:\.lux-product-detail)?)?\[data-product-page-reader\]/.test(selector)) return false;
  const match = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-([\w-]+)/.exec(selector);
  return !match || match[1] === 'contact-action' || !outsideHome.some(pattern => pattern.test(match[1]));
}

// The blog uses the full reader and the event carousel controls on its latest
// posts rail. Leave mixed selector lists intact for shared controls and states.
const outsideBlog = /^(?:home-|about-program|brand-promise-|event-(?:card|copy|detail-link|frame|gallery|meta|thumbnails)|gift-|journal-season|latest-event|market-(?:feature|card)|news-(?:card|center|feature|grid)|partner-card|quote-|topic-preview-)/;
function keepBlogSelector(selector) {
  if (/^#(?:selected-products|product-catalogue|inquiry|mission-objectives|private-label|core-services)\b/.test(selector)) return false;
  const match = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-([\w-]+)/.exec(selector);
  if (match && outsideBlog.test(match[1])) return false;
  if (!match || match[1] === 'contact-action' || /^(?:academy-|blog-|journal-|reader-)/.test(match[1])) return true;
  return !page.test(match[1]) && !component.test(match[1]);
}

// Product lists can open the same galleries and readers as a permalink.
// Only discard other pages' sections, never a dialog, form or mixed rule.
// The template falls back to inner.css for custom blocks from these pages.
function keepProductListSelector(selector) {
  const match = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-([\w-]+)/.exec(selector);
  if (!match) return true;
  const name = match[1];
  if (/^(?:about-lightbox|academy-reader|gallery-(?:dialog|viewer))/.test(name)) return true;
  return !/^(?:about-|academy-|blog-|brand-promise-|gallery-|news-|new-|vision-|footprint-|channel-|collab-|importer-|market-|partnership-case|recent-events-|journal-season|olive-recipe-|topic-preview-)/.test(name)
    && !/^contact-(?:services|main|left|business|network|service-|b2b|choice|results)/.test(name)
    && !/^event-(?:copy|meta|frame|carousel|thumbnails|detail-link|card)/.test(name)
    && !/^recipe-(?:anchor|jump-nav|library|theme|topic)/.test(name);
}

// Unlike the archive, a standalone WordPress article has no catalogue,
// gallery index or services layout. Keep mixed rules and shared overlays.
function keepArticleSelector(selector) {
  const match = /^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-([\w-]+)/.exec(selector);
  if (!match || /^(?:about-lightbox|product-wechat|gallery-(?:dialog|viewer)|event-(?:reader|gallery))/.test(match[1])) return true;
  return !/^(?:products?|caviar|catalogue|about|channel|collab|collection|event|footprint|gallery|importer|market|vision)-/.test(match[1]);
}

function compact(root) {
  root.walkComments(c => {if (!c.text.startsWith('!')) c.remove();});
  root.walk(node => {
    node.raws.before = '';
    if (node.nodes) {
      node.raws.after = '';
      if (node.last?.type === 'decl') node.raws.semicolon = false;
    }
    if (node.type === 'decl') {
      node.raws.between = ':';
      if (node.important) node.raws.important = '!important';
    }
    // Keep descendant spaces, quoted attribute values, escapes and CSS
    // nesting intact. No selector merging or reordering across layers.
    if (node.type === 'rule' && !/["'\\]/.test(node.selector)) {
      node.selector = node.selector.replace(/\s*([>,])\s*/g, '$1');
    }
    if (node.type === 'rule' || node.type === 'atrule') node.raws.between = '';
  });
  return root.toString();
}

function select(root, keep) {
  const copy = root.clone();
  // Only the full inner templates render the editorial sections. Keep the
  // shared lead, card, action and reader metrics in every specialized sheet.
  if ([keepHomeSelector, keepBlogSelector, keepProductListSelector, keepArticleSelector].includes(keep)) {
    copy.walkAtRules('layer', rule => {
      if (rule.params === 'lux-spacing.sections') rule.remove();
    });
  }
  copy.walkRules(rule => {
    if (rule.parent.type === 'atrule' && rule.parent.name.endsWith('keyframes')) return;
    if (!rule.selectors.some(keep)) rule.remove();
  });
  copy.walkAtRules(at => {if (at.nodes?.length === 0) at.remove();});
  return copy;
}

// In the source theme, imports work directly in the browser. At build
// time each module moves up one directory into its containing stylesheet.
function combineStyles(file, folder) {
  const directory = path.join(path.dirname(file), folder);
  const modules = new Set(fs.readdirSync(directory).filter(name => name.endsWith('.css')));
  const css = fs.readFileSync(file, 'utf8').replace(/^@import "([\w-]+)\/([\w-]+\.css)";$/gm, (_, dir, name) => {
    if (dir !== folder || !modules.delete(name)) throw Error('Missing or repeated CSS module: ' + name);
    return fs.readFileSync(path.join(directory, name), 'utf8').replaceAll('url("../', 'url("');
  });
  if (modules.size) throw Error('Unlisted CSS modules: ' + [...modules].join(', '));
  return postcss.parse(css, {from:file});
}

export async function buildHomeAssets(dir, source) {
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const write = (file, content) => fs.writeFileSync(path.join(dir, file), content);
  const integration = combineStyles(path.join(source, 'integration.css'), 'styles');
  const editorial = 'assets/css/home-editorial.css';
  write(editorial, compact(combineStyles(path.join(source, editorial), 'home')));

  function bundleStyles(names, keep) {
    const styles = names.map(name => {
      const file = 'assets/css/' + name + '.css';
      const root = name === 'integration' ? integration : postcss.parse(read(file), {from:file});
      return compact(name === 'integration' || name === 'buttons' ? select(root, keep) : root);
    }).join('').replaceAll('url("../vendor/', 'url("assets/vendor/');
    if (/<\/style|@import|url\(["']?\.\.\//i.test(styles)) throw Error('Invalid inline stylesheet or relative asset URL');
    return styles.replaceAll('url("assets/', 'url("__THEME__/assets/');
  }

  write('home.css', bundleStyles(['tailwind-home', 'home-watermarks-lock', 'newsletter', 'home-editorial', 'integration', 'buttons'], keepHomeSelector));
  // Keep WordPress block styles between the base and integration layers.
  write('blog-base.css', bundleStyles(['tailwind-site', 'newsletter'], keepBlogSelector));
  write('blog-reader.css', bundleStyles(['integration', 'buttons', 'reader-share', 'blog-welcome'], keepBlogSelector));

  // The photo caption depends on the consent banner height. Mount it before
  // the first layout without waiting for core.js or starting any analytics.
  const core = read('assets/js/core.js');
  const start = core.indexOf('const luxCookieConsentKey =');
  const stop = core.indexOf('let luxAnalyticsLoaded =');
  if (start < 0 || stop <= start) throw Error('Missing consent bootstrap');
  const consent = await minify(`(() => {
    if (document.documentElement.classList.contains("lux-welcome-pending")) return;
    ${core.slice(start, stop)}
    luxMountConsentBanner(true);
  })();`, {format: {inline_script: true}});
  write('assets/js/home-consent.js', consent.code);

  // The hero contains inline links only. Defer article references and navigation.
  const links = read('assets/js/content-links.js');
  const end = links.indexOf('\nstyleLuxEditorialLinks();');
  if (end < 0) throw Error('Missing editorial link initializer');
  const hero = await minify(`(() => {
    ${links.slice(0, end)}
    const root = document.querySelector('.lux-academy-page .lux-page-hero-content');
    if (root) styleLuxInlineLinks(root.querySelectorAll(luxEditorialLinkSelector));
  })();`, {format: {inline_script: true}});
  write('blog-hero-links.js', hero.code);

  // Inner pages share the full reader, gallery and product dialogs. Only
  // omit rules entirely anchored to the home or certification components.
  const interior = select(integration, selector =>
    !/^#selected-products(?![\w-])/.test(selector) &&
    !/^(?:(?:html[^ ]*|body)\s+)*(?:body)?\.lux-(?:home-|cert-(?!award-dialog))/.test(selector));
  write('integration.css', compact(integration));
  write('inner.css', compact(interior));
  write('product-list.css', compact(select(interior, keepProductListSelector)));
  write('article.css', compact(select(interior, keepArticleSelector)));
  const withAssets = ['assets/css/market-services.css', 'assets/css/import-export-catalogues.css'];
  for (const file of withAssets) write(file, compact(postcss.parse(read(file), {from:file})));
  for (const file of ['article.css', 'product-list.css', 'inner.css', 'integration.css', ...withAssets]) {
    const styles = read(file);
    if (/<\/style|@import/i.test(styles)) throw Error('Invalid inline sheet: ' + file);
    for (const match of styles.matchAll(/url\(([^)]*)\)/gi)) {
      if (!/^(?:["']?data:|"assets\/|"\.\.\/(?:fonts|media)\/)/i.test(match[1])) throw Error('Unhandled inline URL in ' + file);
    }
  }

  // Keep every selector and its position for the complete fallback layer.
  // Local templates insert the small standalone sheets in their original order.
  for (const name of ['tailwind-site', 'newsletter', 'buttons', 'reader-share',
                      'product-compare', 'product-3d', 'gallery-viewer', 'rituals', 'journal', 'certification', 'new-arrivals', 'our-vision']) {
    const file = 'assets/css/' + name + '.css';
    const styles = compact(postcss.parse(read(file), {from:file}));
    if (/<\/style|@import|url\s*\(\s*(?!data:)/i.test(styles)) {
      throw Error('Inline sheet cannot depend on relative URLs or external CSS: ' + file);
    }
    write(file, styles);
  }

  // Classic scripts share globals and use currentScript for dynamic imports.
  // Optimise each script separately without changing its public names or
  // its position in WordPress's dependency graph.
  for (const name of ['core', 'journal', 'products', 'product-covers', 'academy', 'gallery', 'reader-share',
                      'product-compare', 'content-links', 'home-interactions', 'search', 'chat', 'welcome', 'product-first-view', 'image-fallback',
                      'engagement', 'import-export', 'brand', 'market-insights', 'certification-ui', 'events',
                      'new-arrivals', 'buy-soon', 'event-utils']) {
    const file = 'assets/js/' + name + '.js';
    const output = await minify(read(file), {compress:{passes:2}, mangle:{toplevel:false}, format:{comments:'some'}});
    write(file, output.code);
  }

  // The guide lives in a shadow root. Ship its styles with the deferred
  // script so the first tap doesn't depend on a second round trip.
  const guide = 'assets/js/purchase-guide.js';
  const sheet = compact(postcss.parse(read('assets/css/purchase-guide.css')));
  const bundle = await minify(read(guide), {compress:{global_defs:{__LUXUREAT_GUIDE_CSS__:sheet}}});
  write(guide, bundle.code);
}
