const assert = require('node:assert/strict');
const path = require('node:path');
const {readFileSync} = require('node:fs');
const {createHash} = require('node:crypto');
const {execFileSync} = require('node:child_process');

module.exports = function styles(dir = path.join(__dirname, '../.deploy/luxureat-static')) {
  return (route, detail = null) => {
    const args = [path.join(__dirname, 'render-styles.php'), dir, route];
    if (detail !== null) args.push(detail);
    const sheets = JSON.parse(execFileSync('php', args, {encoding: 'utf8'}));
    for (const [name, html] of Object.entries(sheets)) {
      if (name === 'integration') continue;
      const tag = name === 'home' ? 'data-lux-home-styles' : 'data-lux-blog="' + name + '"';
      const files = [];
      const tags = [...html.matchAll(/<style ([^>]+)>(.*?)<\/style>|<link rel="stylesheet" (.*?) href="https:\/\/example\.test\/theme\/assets\/css\/([\w-]+\.css)\?ver=([a-f0-9]{12})">/gs)];
      assert.equal(tags.map(t => t[0]).join(''), html, 'Unexpected stylesheet tag or order');
      sheets[name] = tags.map(([, inline, css, external, file, version]) => {
        assert.equal(inline || external, tag);
        if (!file) return css;
        files.push(file);
        const text = readFileSync(path.join(dir, 'assets/css', file), 'utf8');
        assert.equal(createHash('sha256').update(text).digest('hex').slice(0, 12), version);
        return text.replaceAll('url("../', 'url("https://example.test/theme/assets/');
      }).join('');
      assert.deepEqual(files, {
        home: ['tailwind-home.css', 'newsletter.css', 'home-editorial.css'],
        base: ['tailwind-site.css', 'newsletter.css'], reader: []
      }[name]);
      assert(!/__THEME__|<\/style|@import|url\((?!data:|"data:|"https:\/\/example\.test\/theme\/assets\/)/i.test(sheets[name]),
        'Invalid stylesheet or asset URL for ' + tag);
      if (name !== 'base') {
        const inline = sheets.integration.replaceAll('url("assets/', 'url("https://example.test/theme/assets/');
        assert(sheets[name].includes(inline), 'Missing route cascade in ' + tag);
      }
    }
    return sheets;
  };
};
