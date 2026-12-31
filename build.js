// node build.js -> docs/ ; node build.js 2 -> docs-2/ (diario condiviso, cartella varianta-2)
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const S = p => fs.readFileSync(path.join(__dirname, p)), W = (p, d) => { p = path.join(__dirname, p); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, d); };
const due = process.argv[2] === '2', out = due ? 'docs-2/' : 'docs/';
const f = { 'logo.js': `self.LOGO="data:image/png;base64,${S('public/icons/logo.png').toString('base64')}";` };
for (const k of ['index.html', 'style.css', 'logic.js', 'xlsx.js', 'app.js', 'nastavitve.js', 'firebase-config.js', 'sync.js', 'manifest.webmanifest', 'sw.js']) f[k] = S(due && k === 'nastavitve.js' ? 'varianta-2/' + k : 'src/' + k);
for (const i of [180, 192, 512]) f[`icons/icon-${i}.png`] = S(`${due ? 'varianta-2' : 'public'}/icons/icon-${i}.png`);
f['vendor/firebase.js'] = S('public/vendor/firebase.js');
if (due) {
  f['index.html'] = String(f['index.html']).replace('<title>Dnevnik treningov', '<title>Dnevnik 2').replace('app-title" content="Dnevnik"', 'app-title" content="Dnevnik 2"');
  f['manifest.webmanifest'] = String(f['manifest.webmanifest']).replace('"Dnevnik treningov"', '"Dnevnik 2"').replace('"Dnevnik"', '"Dnevnik 2"');
}
const h = crypto.createHash('sha256'); Object.values(f).forEach(d => h.update(d));
f['sw.js'] = String(f['sw.js']).replaceAll('__KLJUC__', due ? 'drugi' : 'dnevnik').replace('__VERSIONE__', h.digest('hex').slice(0, 10));
for (const k in f) W(out + k, f[k]);
W(out + '.nojekyll', '');
if (!due && fs.existsSync(path.join(__dirname, 'anteprima.js'))) require('./anteprima.js')(f, S, W); // solo in locale
console.log('ok', out, Object.keys(f).length);
