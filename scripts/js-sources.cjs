const fs = require('node:fs');
const path = require('node:path');

// The ordered parts form one classic script or one ES module, preserving scope.
// Tests and production use the same source, before Terser compresses it.
function readScript(name, root = path.join(__dirname, '../theme/assets/js')) {
  const dir = path.join(root, name);
  if (!fs.existsSync(dir)) return fs.readFileSync(dir + '.js', 'utf8');
  const files = fs.readdirSync(dir).filter(file => /^\d+-.*\.js$/.test(file)).sort();
  if (!files.length) throw new Error('Empty script module directory: ' + dir);
  return files.map(file => fs.readFileSync(path.join(dir, file), 'utf8')).join('\n');
}

exports.readScript = readScript;
