// Puts Dibu into the footer of every page from the one drawing, tools/dibu-art.js, which is a copy of the app's
// app/renderer/dibu-art.js. Change the drawing there, copy it here, then run: node tools/dibu.js
//   node tools/dibu.js --check                         says which pages are out of date, changes nothing
//   node tools/dibu.js --check path/to/dibu-art.js     also checks that the copy here matches the app's file
const fs = require('fs'), path = require('path');
const A = require('./dibu-art.js'), ROOT = path.join(__dirname, '..');
const check = process.argv.includes('--check'), app = process.argv[process.argv.indexOf('--check') + 1];
const dog = A.svg({ cls: 'fred-svg' }), paws = A.pawsSvg();
let old = 0, pages = 0;
for (const f of fs.readdirSync(ROOT).filter((n) => n.endsWith('.html'))) {
  const p = path.join(ROOT, f), was = fs.readFileSync(p, 'utf8');
  if (!was.includes('class="fred-ledge"')) continue;
  pages++;
  const now = was.replace(/(<a class="fred-link"[^>]*>)<svg[\s\S]*?<\/svg>/, (_, a) => a + dog)
    .replace(/(<div class="fred-paws"[^>]*>)<svg[\s\S]*?<\/svg>/, (_, a) => a + paws);
  if (now === was) continue;
  old++; if (check) console.log('out of date:', f); else fs.writeFileSync(p, now);
}
if (check && app && !fs.readFileSync(app).equals(fs.readFileSync(path.join(__dirname, 'dibu-art.js')))) { old++; console.log('tools/dibu-art.js is not the same as', app); }
console.log(`${pages} pages, ${old} ${check ? 'out of date' : 'changed'}`);
if (check && old) process.exit(1);
