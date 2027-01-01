import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import {minify} from 'terser';
import {styleIndex} from './style-index.mjs';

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
  const script = file => fs.readFileSync(path.join(source, 'assets/js', file), 'utf8');
  const read = file => fs.readFileSync(path.join(dir, file), 'utf8');
  const write = (file, content) => fs.writeFileSync(path.join(dir, file), content);
  const integration = combineStyles(path.join(source, 'integration.css'), 'styles');
  const editorial = 'assets/css/home-editorial.css';
  write(editorial, compact(combineStyles(path.join(source, editorial), 'home')));

  // The photo caption depends on the consent banner height. Mount it before
  // the first layout without waiting for core.js or starting any analytics.
  const consent = await minify(`(() => {
    if (document.documentElement.classList.contains("lux-welcome-pending")) return;
    ${script('core/02-consent.js')}
    luxMountConsentBanner(true);
  })();`, {format: {inline_script: true}});
  write('assets/js/home-consent.js', consent.code);

  // The hero contains inline links only. Defer article references and navigation.
  const hero = await minify(`(() => {
    ${script('content-links/01-editorial.js')}
    const root = document.querySelector('.lux-academy-page .lux-page-hero-content');
    if (root) styleLuxInlineLinks(root.querySelectorAll(luxEditorialLinkSelector));
  })();`, {format: {inline_script: true}});
  write('blog-hero-links.js', hero.code);

  // Store every sheet once. The index is generated after minification so
  // its UTF-8 byte ranges also work for non-ASCII CSS strings in PHP.
  write('integration.css', compact(integration));
  // The unbuilt theme uses the scoped sheet directly. Publish the exact
  // page variants in the same order, without the other palette or scopes.
  const utilities = 'assets/css/tailwind.css';
  const base = postcss.parse(read(utilities), {from:utilities});
  const scopes = {home: ':where(.lux-home-root) ', site: ':where(:root:not(.lux-home-root)) '};
  for (const [variant, scope] of Object.entries(scopes)) {
    const sheet = base.clone();
    sheet.walkRules(rule => {
      const prefix = Object.values(scopes).find(s => rule.selector.startsWith(s));
      if (!prefix) return;
      if (!rule.selectors.every(s => s.startsWith(prefix))) throw Error('Mixed utility scopes: ' + rule.selector);
      if (prefix !== scope) rule.remove();
      else rule.selector = rule.selector.replaceAll(prefix, '');
    });
    write('assets/css/tailwind-' + variant + '.css', compact(sheet).trim());
  }
  fs.unlinkSync(path.join(dir, utilities));
  for (const name of ['home-watermarks-lock', 'newsletter',
                      'buttons', 'blog-welcome', 'reader-share', 'product-compare', 'product-3d',
                      'gallery-viewer', 'rituals', 'journal', 'certification', 'new-arrivals', 'our-vision',
                      'market-services', 'import-export-catalogues']) {
    const file = 'assets/css/' + name + '.css';
    write(file, compact(postcss.parse(read(file), {from:file})));
  }
  const sheets = fs.readdirSync(path.join(dir, 'assets/css')).filter(name => name.endsWith('.css'));
  for (const file of ['integration.css', ...sheets.map(name => 'assets/css/' + name)]) {
    const styles = read(file);
    if (/<\/style|@import/i.test(styles)) throw Error('Invalid inline sheet: ' + file);
    for (const match of styles.matchAll(/url\(([^)]*)\)/gi)) {
      if (!/^(?:["']?data:|"assets\/|"\.\.\/(?:fonts|media|vendor)\/)/i.test(match[1])) throw Error('Unhandled inline URL in ' + file);
    }
  }
  write('style-index.json', styleIndex(read));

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
