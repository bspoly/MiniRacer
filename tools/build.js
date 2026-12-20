// Builds MiniRacer.html (the one file the game ships as) from src/: src/shell.html with every src/js/*.js
// joined in name order where the //@@SCRIPTS@@ line is. All the parts share one script, so the order matters
// (a let/const must come before code that runs at load and uses it); function declarations work from anywhere.
//   node tools/build.js          build (refuses if MiniRacer.html was edited by hand since the last build)
//   node tools/build.js --check  only report whether MiniRacer.html is up to date (exit code 1 if not)
//   node tools/build.js --force  build even over a hand-edited MiniRacer.html
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const root = path.resolve(__dirname, '..'), out = path.join(root, 'MiniRacer.html'), stamp = path.join(root, 'src', '.built');
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex');

function assemble() {
  const dir = path.join(root, 'src', 'js');
  const parts = fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort();
  const shell = fs.readFileSync(path.join(root, 'src', 'shell.html'), 'utf8');
  const marker = '//@@SCRIPTS@@\r\n';
  if (!shell.includes(marker)) throw new Error('src/shell.html has no //@@SCRIPTS@@ line');
  const js = parts.map(f => fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r?\n/g, '\r\n')).join('');
  return { html: shell.replace(marker, () => js), parts };
}

function build({ force = false, quiet = false } = {}) {
  const { html, parts } = assemble();
  const cur = fs.existsSync(out) ? fs.readFileSync(out, 'utf8') : '';
  if (cur === html) return { changed: false, parts };
  const last = fs.existsSync(stamp) ? fs.readFileSync(stamp, 'utf8').trim() : '';
  if (cur && hash(cur) !== last && !force) throw new Error('MiniRacer.html was changed by hand since the last build: move those edits into src/ (or build with --force to overwrite them)');
  fs.writeFileSync(out, html);
  fs.writeFileSync(stamp, hash(html) + '\n');
  if (!quiet) console.log('built MiniRacer.html from', parts.length, 'parts,', html.length, 'chars');
  return { changed: true, parts };
}

module.exports = { assemble, build };
if (require.main === module) {
  try {
    if (process.argv.includes('--check')) {
      const ok = assemble().html === fs.readFileSync(out, 'utf8');
      console.log(ok ? 'MiniRacer.html is up to date' : 'MiniRacer.html is OUT OF DATE: run node tools/build.js');
      process.exit(ok ? 0 : 1);
    }
    const r = build({ force: process.argv.includes('--force') });
    if (!r.changed) console.log('MiniRacer.html already up to date');
  } catch (e) { console.error(e.message); process.exit(1); }
}
