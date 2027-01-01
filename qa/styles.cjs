const assert = require('node:assert/strict');
const path = require('node:path');
const {execFileSync} = require('node:child_process');

module.exports = function styles(dir = path.join(__dirname, '../.deploy/luxureat-static')) {
  return (route, detail = null) => {
    const args = [path.join(__dirname, 'render-styles.php'), dir, route];
    if (detail !== null) args.push(detail);
    const sheets = JSON.parse(execFileSync('php', args, {encoding: 'utf8'}));
    for (const [name, html] of Object.entries(sheets)) {
      if (name === 'integration') continue;
      const tag = name === 'home' ? 'data-lux-home-styles' : 'data-lux-blog="' + name + '"';
      const match = html.match(new RegExp('^<style ' + tag + '>(.+)</style>$', 's'));
      assert(match && !/__THEME__|<\/style|@import|url\((?!data:|"data:|"https:\/\/example\.test\/theme\/assets\/)/i.test(match[1]),
        'Invalid inline stylesheet or asset URL for ' + tag);
      sheets[name] = match[1];
      if (name !== 'base') {
        const inline = sheets.integration.replaceAll('url("assets/', 'url("https://example.test/theme/assets/');
        assert(sheets[name].includes(inline), 'Missing route cascade in ' + tag);
      }
    }
    return sheets;
  };
};
