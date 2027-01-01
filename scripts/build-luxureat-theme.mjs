import {readScript} from './js-sources.cjs';
import {buildHomeAssets} from './home-assets.mjs';
import {pathToFileURL} from 'node:url';
import {minify} from 'terser';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';

const source = path.resolve(process.argv[2] || '.');
const output = path.resolve(process.argv[3] || '.deploy');
const themeSource = path.join(source, 'theme');
const themeOutput = path.join(output, 'luxureat-static');
if (themeOutput === themeSource || themeOutput.startsWith(themeSource + path.sep)) throw new Error('Build output must be outside the theme source.');
fs.mkdirSync(output, {recursive:true});
fs.rmSync(themeOutput, {recursive:true,force:true});
// Chinese uses system fonts. Keep local webfont archives out of the bundle.
const moduleDirs = new Set([path.join(themeSource, 'styles'), path.join(themeSource, 'assets/css/home')]);
const fontRoot = path.join(themeSource, 'assets/fonts');
fs.cpSync(themeSource, themeOutput, {
  recursive: true,
  filter: file => !moduleDirs.has(file) && (path.dirname(file) !== fontRoot ||
    !/^(?:chinese$|ChineseTypography-|KingHwa|LuxurEatZhiSong|LXGWNeoZhiSong)/i.test(path.basename(file))),
});
const jsDir = path.join(themeOutput,'assets/js');
for (const name of ['core', 'journal', 'products', 'content-links', 'product-3d-jar']) {
  const dir = path.join(jsDir, name);
  if (!fs.existsSync(dir)) continue;
  fs.writeFileSync(dir + '.js', readScript(name, jsDir));
  fs.rmSync(dir, {recursive:true});
}
await buildHomeAssets(themeOutput, themeSource);

// Generate the PHP eligibility index from the renderer styles. No product
// records, geometry or texture URLs are added to the HTML or catalogue JS.
const styles = new Map();
for (const kind of ['caviar','jar','pasta']) {
  const file = path.join(themeSource, 'assets/js/product-model-' + kind + '.js');
  const {designs} = await import(pathToFileURL(file));
  for (const id of designs) {
    if (!/^[a-z0-9-]+$/.test(id) || styles.has(id)) throw Error('Invalid model style selector');
    styles.set(id,kind);
  }
}
fs.writeFileSync(path.join(themeOutput,'model-styles.php'), [
  '<?php', "defined('ABSPATH') || exit;", 'return array(',
  ...[...styles].map(([id,kind]) => "    '" + id + "' => '" + kind + "',"), ');', ''
].join('\n'));
const models = fs.readdirSync(jsDir).filter(n => /^product-(?:3d|model)[-a-z]*\.js$/.test(n)).sort();
for (const name of models) {
  const file = path.join(jsDir,name);
  const output = await minify(fs.readFileSync(file,'utf8'), {module:true, compress:{passes:2}});
  fs.writeFileSync(file,output.code);
}

// The WordPress deployer rewrites mtimes even when a file is unchanged.
// Hash the final bytes, including any home bundle transformations.
const versions = new Map();
for (const dir of ['assets/css', 'assets/fonts', 'assets/js', '']) {
  for (const file of fs.readdirSync(path.join(themeOutput, dir)).sort()) {
    if (!/^[a-zA-Z0-9_-]+\.(css|js|woff2)$/.test(file) || (!dir && file !== 'integration.css')) continue;
    const name = path.posix.join(dir, file);
    const bytes = fs.readFileSync(path.join(themeOutput, name));
    versions.set(name, createHash('sha256').update(bytes).digest('hex').slice(0, 12));
  }
}
// Only scripts that propagate their own query string to another file need
// a shared version. Include each loader's deferred CSS and vendor assets.
function versionGroup(names, dependencies = []) {
  const members = names.map(name => 'assets/js/' + name + '.js');
  const hash = createHash('sha256');
  for (const file of [...members, ...dependencies]) {
    hash.update(file).update(fs.readFileSync(path.join(themeOutput, file)));
  }
  const version = hash.digest('hex').slice(0, 12);
  for (const name of members) versions.set(name, version);
}
versionGroup(['core', 'engagement', 'product-covers']);
versionGroup(['academy', 'journal']);
versionGroup(['reader-share'], ['assets/css/reader-share.css', 'assets/js/vendor/qrcode.js']);
versionGroup(['product-compare'], ['assets/css/product-compare.css']);
versionGroup(['products', ...models.map(n => n.slice(0, -3))], ['assets/css/product-3d.css']);
const rows = [...versions].map(([name, version]) => "    '" + name + "' => '" + version + "',");
fs.writeFileSync(path.join(themeOutput, 'asset-versions.php'),
  ["<?php", "defined('ABSPATH') || exit;", "return array(", ...rows, ");", ""].join('\n'));
const functionsFile = path.join(themeOutput,'functions.php');
const buildId = String(process.env.GITHUB_SHA || 'development').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,64);
fs.writeFileSync(functionsFile,fs.readFileSync(functionsFile,'utf8').replaceAll('__LUXUREAT_BUILD_ID__',buildId));
const archive = path.join(output,'luxureat-static-theme.zip');
fs.rmSync(archive,{force:true});
execFileSync('zip',['-qr',archive,'luxureat-static'],{cwd:output});
console.log(`Built the visual theme from ${themeSource}; content and business media remain in WordPress.`);
