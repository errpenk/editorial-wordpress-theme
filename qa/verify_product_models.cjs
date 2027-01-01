const {readScript} = require('../scripts/js-sources.cjs');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {gzipSync} = require('node:zlib');
const root = path.join(__dirname, '../.deploy/luxureat-static');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

// Check the production modules, not just the unminified development tree.
// The PHP index selects a drawing, never a fallback photograph.
async function checkPackage() {
  // Keep the module URL and import.meta.url relative imports stable. Only
  // the single, compressed renderer should reach the theme archive.
  const jar = 'assets/js/product-3d-jar';
  const {minify} = require('terser');
  const compiled = await minify(readScript('product-3d-jar'), {module:true, compress:{passes:2}});
  assert.equal(read(jar + '.js'), compiled.code);
  assert(!fs.existsSync(path.join(root, jar)));
  const index = read('model-styles.php');
  const selector = /'([a-z0-9-]+)' => '(jar|caviar|pasta)'/g;
  const styles = new Map([...index.matchAll(selector)].map(([,id,kind]) => [id,kind]));
  const versions = read('asset-versions.php');
  const runtime = versions.match(/'assets\/js\/products.js' => '(\w+)'/)[1];
  for (const kind of ['jar','pasta','caviar']) {
    const profileFile = 'assets/js/product-model-' + kind + '.js';
    const {profile,designs} = await import('data:text/javascript;base64,' + Buffer.from(read(profileFile)).toString('base64'));
    assert.ok(designs.length);
    assert.equal(profile('unmapped-example', []), null);
    for (const id of designs) {
      assert.equal(styles.get(id),kind);
      styles.delete(id);
    }
    const renderer = 'assets/js/product-3d-' + (kind === 'caviar' ? 'tin' : kind) + '.js';
    const bytes = [profileFile,renderer,'assets/js/product-3d.js','assets/js/product-3d-gl.js','assets/css/product-3d.css']
      .reduce((n,file) => {
        const content = read(file);
        assert.doesNotMatch(content, /wp-content\/uploads\/|data:image\//);
        if (file.endsWith('.js')) assert.ok(versions.includes("'" + file + "' => '" + runtime + "'"));
        return n + gzipSync(content).length;
      },0);
    assert.ok(bytes < 48*1024, 'Unexpected increase in deferred model size for ' + kind);
  }
  assert.equal(styles.size,0);
}

// No network, canvas, image construction or GPU access while mounting the button.
const script = readScript('products');
const start = script.indexOf('const luxProductsScript');
const mount = script.slice(start, script.indexOf('function luxProductInfo',start));
const rails = [];
const expand = {className:'lux-product-expand'};
const slide = {inert:false};
const frames = {children:[slide],append(el){ this.children.push(el); }};
const stage = {
  querySelector(key) { return {'.lux-product-frames':frames,'.lux-product-expand':expand}[key]; },
  append(el) { rails.push(el); }
};
const page = {dataset:{productSource:'en-example'}, querySelector:()=>null};
const gallery = {dataset:{},closest:()=>page,addEventListener(){}};
let contexts=0,released=0,style;
const document = {
  head:{append(link) { style=link; link.onload(); }},
  currentScript:{src:'https://example.test/js/products.js?ver=test'},
  createElement(tag) {
    if (tag==='canvas') return {
      getContext(kind) {
        assert.equal(kind,'webgl2');
        contexts++;
        return {isContextLost:()=>false,getExtension:()=>({loseContext(){released++;}})};
      },
      addEventListener(){}
    };
    if (tag==='link') return {};
    assert.ok(['div','button'].includes(tag), 'Unexpected gallery element ' + tag);
    return {
      children:[], style:{}, append(...nodes){this.children.push(...nodes);},
      querySelector:()=>null, contains:()=>false, setAttribute(name,value){this[name]=value;},
      addEventListener(type,fn){this[type]=fn;},
      remove(){frames.children=frames.children.filter(child=>child!==this);}
    };
  }
};
const run = vm.runInNewContext(mount + '\nluxProductModelButton', {
  document,window:{addEventListener(){}},URL,AbortController,queueMicrotask
});
for (const kind of ['', 'invalid','caviar','jar']) {
  gallery.dataset.luxModel = kind;
  run(stage,gallery,'en');
}
assert.equal(rails.length,0);
gallery.dataset.luxModel = 'pasta';
const model = run(stage,gallery,'en',{},()=>0);
assert.equal(rails.length,1);
const [first,trigger] = rails[0].children;
assert.equal(first,expand);
assert.equal(trigger.className,'lux-3d-trigger');
assert.equal(trigger['aria-pressed'],'false');
assert.equal(model.expand(),false);
assert.equal(contexts,0);
assert.equal(style,undefined);

// Cancel before imports settle. No extra window or late fallback may open.
async function checkCancel() {
  const opening = trigger.click();
  assert.equal(contexts,1);
  assert.equal(style.href,'https://example.test/css/product-3d.css?ver=test');
  assert.equal(trigger['aria-pressed'],'true');
  assert.equal(slide.inert,true);
  assert.equal(frames.children[1].className,'lux-3d-viewer');
  assert.equal(frames.children[1].style.gridRow,'1 / span 1');
  await trigger.click();
  await opening;
  assert.equal(released,1);
  assert.equal(slide.inert,false);
  assert.equal(frames.children.length,1);
  assert.equal(rails[0].children.length,2);
  assert.equal(trigger['aria-pressed'],'false');
}

// A sufficiently detailed version already displayed by WP can be reused.
const viewer = fs.readFileSync('theme/assets/js/product-3d.js','utf8');
const source = viewer.slice(viewer.indexOf('function coverSource'),viewer.indexOf('function currentModel'));
const select = vm.runInNewContext(source + '\ncoverSource', {
  URL,location:{origin:'https://example.test'}, document:{baseURI:'https://example.test/'},
  innerWidth:390,innerHeight:840,devicePixelRatio:2
});
const photo = {src:'/full.webp', currentSrc:'https://example.test/m.webp',
  srcset:'/small.webp 480w, /m.webp 900w, /l.webp 1000w',
  getAttribute:key=>key==='width'?'1200':'2400'};
assert.equal(select(photo),photo.currentSrc);
photo.currentSrc = 'https://example.test/small.webp';
assert.equal(select(photo),'https://example.test/m.webp');
photo.srcset = '/small.webp 480w';
assert.equal(select(photo),photo.src);
// Reuse only a matching, fully loaded same-origin image.
async function checkArtwork() {
  const block = viewer.slice(viewer.indexOf('async function artwork'),viewer.indexOf('function alignLid'));
  class Image { async decode() {} }
  const load = vm.runInNewContext(block + '\nartwork', {URL,Image,location:{origin:'https://example.test'},document:{baseURI:'https://example.test/'}});
  const signal=new AbortController().signal;
  const cover={currentSrc:'https://example.test/cover.webp',naturalWidth:1200,complete:true};
  assert.equal(await load(cover.currentSrc,signal,cover),cover);
  const larger = await load('https://example.test/large.webp',signal,cover);
  assert.equal(larger.src,'https://example.test/large.webp');
  const remote = {...cover,currentSrc:'https://images.example.test/cover.webp'};
  assert.equal((await load(remote.currentSrc,signal,remote)).crossOrigin,'anonymous');
}

// The rolling 5x5 filter must preserve the original wrap, seed and rounding.
function checkGrain() {
  const tin=readScript('product-3d-tin'), gl=readScript('product-3d-gl');
  const random=gl.slice(gl.indexOf('function randomSource'),gl.indexOf('export const camera'));
  const grain=tin.slice(tin.indexOf('const grainSize'),tin.indexOf('function grainTexture'));
  const [size,rand,pixels]=vm.runInNewContext(random + grain + '\n[grainSize,randomSource(2371),makeGrain()]');
  assert.equal(size,512);
  const raw=Uint8Array.from({length:size*size},()=>rand()*256), expected=new Uint8ClampedArray(raw.length);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    let sum=0;
    for(let j=y-2;j<=y+2;j++)for(let i=x-2;i<=x+2;i++)sum+=raw[((j+size)%size)*size+(i+size)%size];
    expected[y*size+x]=127.5+.91*(raw[y*size+x]-sum/25);
  }
  assert.ok(Buffer.from(expected).equals(Buffer.from(pixels)));
}
checkGrain();
Promise.all([checkPackage(),checkCancel(),checkArtwork()]).catch(error=>{console.error(error);process.exitCode=1;});
