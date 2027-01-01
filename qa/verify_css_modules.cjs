const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const postcss = require('postcss');

const build = process.argv[2] || '.deploy/luxureat-static';
const render = require('./styles.cjs')(build);
const read = file => fs.readFileSync(file, 'utf8');

// Compare the enclosing selectors, layers, media queries and values in
// source order. Formatting and relative URL bases may change in a bundle.
function declarations(file) {
  const values = [];
  const base = file.startsWith('theme/') ? 'theme' : build;
  const root = postcss.parse(read(file), {from:file});
  root.walkDecls(decl => {
    const scope = [];
    for (let node = decl.parent; node.type !== 'root'; node = node.parent) {
      scope.unshift(node.type === 'rule' ? node.selector.replace(/\s*([>,])\s*/g, '$1') : [node.name, node.params]);
    }
    const value = decl.value.replace(/url\("(\.\.\/|assets\/)([^"]+)"/g, (_, prefix, tail) =>
      'url("' + path.relative(base, path.join(path.dirname(file), prefix + tail)) + '"');
    values.push([scope, decl.prop, value, !!decl.important]);
  });
  return values;
}

for (const name of ['integration.css', 'assets/css/home-editorial.css', 'assets/css/market-services.css', 'assets/css/import-export-catalogues.css']) {
  const source = path.join('theme', name);
  const target = path.join(build, name);
  const imports = postcss.parse(read(source)).nodes.filter(node => node.name === 'import');
  const files = imports.length ? imports.map(rule => path.join(path.dirname(source), JSON.parse(rule.params))) : [source];
  assert(!read(target).includes('@import'), name);
  assert.deepEqual(declarations(target), files.flatMap(declarations), name);
}

for (const folder of ['styles', 'assets/css/home']) assert(!fs.existsSync(path.join(build, folder)));
for (const [route, detail] of [['contact'], ['blog', '<main data-text-entry="item"></main>'], ['product']]) {
  assert(!render(route, detail).integration.includes('#selected-products>.grid'), route);
}
const blog = render('blog').reader;
assert(blog.includes('.lux-contact-action{display:none') && !blog.includes('#private-label{'));
console.log('PASS stylesheet order, responsive rules, asset paths and route-specific controls.');
