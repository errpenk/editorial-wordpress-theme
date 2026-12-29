const fs = require('node:fs'), assert = require('node:assert/strict');
const head = fs.readFileSync('theme/chinese-fonts.php', 'utf8');
assert.doesNotMatch(head, /<script|document\.fonts|lux-font-pending|visibility\s*:\s*hidden|@font-face|\.woff/);
for (const file of ['theme/integration.css', 'theme/assets/js/core.js','theme/assets/js/journal.js']) {
  assert.doesNotMatch(fs.readFileSync(file, 'utf8'), /lux-font-pending|lux-waiting-for-photos|lux-defer-product-fonts|initLuxProductFonts|KingHwa|ZhiSong/, file);
}
for (const file of ['integration.css','home.css','blog-reader.css','inner.css','product-list.css']) {
  const css = fs.readFileSync('.deploy/luxureat-static/'+file, 'utf8');
  assert.match(css, /--lux-sans:[^;{}]*PingFang SC[^;{}]*Microsoft YaHei[^;{}]*sans-serif/, file);
  for (const key of ['page-heading','zh-headline','zh-body']) {
    assert.match(css,new RegExp('--lux-'+key+':\\s*var\\(--lux-sans\\)\\s*!important'),file+' '+key);
  }
}
console.log('PASS Chinese headings and body use the system stack without waiting for scripts, fonts or images.');
