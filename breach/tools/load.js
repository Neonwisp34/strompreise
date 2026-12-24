/* Loads the classic scripts into Node for headless simulation. Usage: const B = require('./load')(); */
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..');
/** Script order comes from index.html so browser and Node never drift. `headless` skips anything needing a DOM. */
module.exports = function (extra = []) {
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'js/manifest.json'), 'utf8'));
  for (const f of manifest.headless.concat(extra)) { const p = path.join(ROOT, f); if (!fs.existsSync(p)) { if (process.env.BREACH_STRICT) throw new Error('missing ' + f); continue; } vm.runInThisContext(fs.readFileSync(p, 'utf8'), { filename: p }); }
  return globalThis.BREACH;
};
