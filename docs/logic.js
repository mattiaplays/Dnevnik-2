/* Pravila dnevnika: štetje, statistika, spremembe. Brez zaslona, da jih lahko preverimo s testi. */
(function (g) {
const X = !!(g.APP && g.APP.dodatno); // dodatna polja drugega dnevnika
const DISC = ['DAY OFF', 'FREE SKI', 'SL', 'PSL', 'GS', 'SG'];
const SNEG = ['Ledeno', 'Trdo', 'Kompaktno', 'Mehko'];
const VREME = ['Sonce', 'Oblačno', 'Megla', 'Sneg', 'Dež'];
const NAKL = ['Strmo', 'Srednje', 'Položno', 'Valovito'];
const POLJA = { d: 'Datum', kraj: 'Kraj', disc: 'Disciplina', razd: 'Razdalja med vrati', zav: 'Število zavojev', voz: 'Število voženj', sneg: 'Snežna podlaga', vreme: 'Vremenski pogoji', nakl: 'Naklonina', ...(X ? { poc: 'Počutje mentalno', tez: 'Fizične težave', zad: 'Zadovoljstvo s treningom' } : {}) };
const besede = v => [].concat(v || []).join(', ');
const dva = n => String(n).padStart(2, '0');
const iso = t => `${t.getFullYear()}-${dva(t.getMonth() + 1)}-${dva(t.getDate())}`;
const zig = t => `${iso(t)} ${dva(t.getHours())}:${dva(t.getMinutes())}:${dva(t.getSeconds())}`;
const datum = d => { const [y, m, n] = d.split('-').map(Number); return `${n}. ${m}. ${y}`; };
const skupaj = r => (r.disc === 'DAY OFF' ? 0 : (r.zav || 0) * (r.voz || 0));
const prikaz = (f, v) => (f === 'd' ? datum(v) : Array.isArray(v) ? v.join(', ') : v == null ? '' : String(v)) || 'prazno';
const ziv = z => z.filter(r => !r.del);
const uredi = z => ziv(z).sort((a, b) => (a.d < b.d ? 1 : a.d > b.d ? -1 : a.ts < b.ts ? 1 : -1));
const naDan = (z, d, razen) => ziv(z).filter(r => r.d === d && r.id !== razen);

/* DAY OFF nima podatkov o smučanju. */
function ocisti(r) {
  if (r.disc !== 'DAY OFF') return r;
  return { ...r, razd: '', zav: null, voz: null, sneg: X ? [] : '', vreme: [], nakl: [], ...(X ? { zad: null } : {}) };
}
/* Vrne nov zapis z zabeleženimi spremembami ali null, če se ni nič spremenilo. */
function spremeni(star, nov, zdaj, upd = zdaj) {
  nov = ocisti(nov);
  const s = [];
  for (const f in POLJA) if (JSON.stringify(star[f]) !== JSON.stringify(nov[f])) s.push({ t: zdaj, f, p: star[f], n: nov[f] });
  return s.length ? { ...star, ...nov, id: star.id, ts: star.ts, upd, spr: [...(star.spr || []), ...s] } : null;
}
function delez(z, f, vse) {
  const n = Object.fromEntries(vse.map(k => [k, 0]));
  for (const r of z) for (const v of [].concat(r[f] || [])) if (v in n) n[v]++;
  return deli(vse, n);
}
function deli(vse, n) {
  const sk = vse.reduce((a, k) => a + n[k], 0);
  return { sk, v: vse.map(k => ({ k, n: n[k], p: sk ? n[k] / sk * 100 : 0 })) };
}
/* Naklonina pri FREE SKI ne šteje v statistiko. */
function statistika(vsi) {
  const z = ziv(vsi), t = z.filter(r => r.disc !== 'DAY OFF'), dni = {};
  t.forEach(r => (dni[r.d] = (dni[r.d] || 0) + 1));
  const zd = Object.fromEntries(DISC.slice(1).map(k => [k, 0]));
  t.forEach(r => (zd[r.disc] += skupaj(r)));
  const pov = f => { const v = z.map(r => r[f]).filter(Boolean); return { n: v.length, p: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }; };
  return {
    ...(X ? { poc: pov('poc'), zad: pov('zad'), tez: z.filter(r => r.tez === 'DA').length } : {}),
    dni: Object.keys(dni).length, treningi: t.length,
    prosto: new Set(z.filter(r => r.disc === 'DAY OFF' && !dni[r.d]).map(r => r.d)).size,
    vec: Object.keys(dni).filter(d => dni[d] > 1).sort(),
    voznje: t.reduce((a, r) => a + (r.voz || 0), 0), zavoji: t.reduce((a, r) => a + skupaj(r), 0),
    disc: deli(DISC.slice(1), zd), vreme: delez(t, 'vreme', VREME), nakl: delez(t.filter(r => r.disc !== 'FREE SKI'), 'nakl', NAKL), sneg: delez(t, 'sneg', SNEG),
  };
}
/* Kraji: najprej zadnji uporabljeni. */
const kraji = z => [...new Map(uredi(z).map(r => [r.kraj.toLocaleLowerCase('sl'), r.kraj]).reverse()).values()].sort((a, b) => {
  const u = uredi(z).map(r => r.kraj); return u.indexOf(a) - u.indexOf(b);
});
/* Isti kraj z drugačnimi velikimi črkami ali presledki ne ustvari novega imena. */
function kraj(z, v) {
  v = v.trim().replace(/\s+/g, ' ');
  return kraji(z).find(k => k.toLocaleLowerCase('sl') === v.toLocaleLowerCase('sl')) || v;
}
const razdalja = (a, b) => { a = +a || 0; b = +b || 0; // tudi 9.5
  if (!a && !b) return ''; if (!a || !b || a === b) return String(a || b); return a < b ? `${a}-${b}` : `${b}-${a}`; };
const mnoz = (n, o) => { const m = n % 100; return o[m === 1 ? 0 : m === 2 ? 1 : m === 3 || m === 4 ? 2 : 3]; };
/* Preveri uvoženo kopijo; vrne samo veljavne zapise. */
function preberi(o) {
  const s = v => (typeof v === 'string' ? v : ''), n = v => (Number.isFinite(v) && v > 0 ? v : null), l = (v, vse) => vse.filter(k => Array.isArray(v) && v.includes(k));
  const ocena = v => (Number.isInteger(v) && v >= 1 && v <= 10 ? v : null);
  if (!o || !Array.isArray(o.zapisi)) throw Error('Datoteka ni kopija dnevnika.');
  return o.zapisi.filter(r => r && /^[\w-]+$/.test(r.id) && /^\d{4}-\d\d-\d\d$/.test(r.d) && DISC.includes(r.disc)).map(r => ({
    id: r.id, ts: s(r.ts), upd: s(r.upd) || s(r.ts), d: r.d, kraj: s(r.kraj), disc: r.disc, razd: s(r.razd), zav: n(r.zav), voz: n(r.voz),
    sneg: X ? SNEG.filter(k => [].concat(r.sneg || []).includes(k)) : SNEG.includes(r.sneg) ? r.sneg : '', vreme: l(r.vreme, VREME), nakl: l(r.nakl, NAKL),
    ...(X ? { poc: ocena(r.poc), tez: ['DA', 'NE'].includes(r.tez) ? r.tez : '', zad: ocena(r.zad) } : {}),
    spr: Array.isArray(r.spr) ? r.spr.filter(x => x && x.f in POLJA).map(x => ({ t: s(x.t), f: x.f, p: x.p ?? null, n: x.n ?? null })) : [], ...(r.del ? { del: s(r.del) } : {}),
  }));
}
/* Združi dva seznama: pri istem zapisu velja novejša sprememba. */
function zdruzi(a, b) {
  const m = new Map(a.map(r => [r.id, r]));
  for (const r of b) { const x = m.get(r.id); if (!x || r.upd > x.upd) m.set(r.id, r); }
  return [...m.values()];
}
/* Preglednica (CSV) z enakimi stolpci kot obrazec. Datumi: 2026-09-08 ali 8. 9. 2026. */
function izCsv(t) {
  t = t.replace(/^\ufeff/, ''); const loc = (t.split('\n')[0].match(/;/g) || []).length > 5 ? ';' : ',', vr = [[]]; let c = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const x = t[i];
    if (q) { if (x !== '"') c += x; else if (t[i + 1] === '"') { c += x; i++; } else q = false; }
    else if (x === '"') q = true; else if (x === loc) { vr.at(-1).push(c.trim()); c = ''; }
    else if (x === '\n') { vr.at(-1).push(c.trim()); c = ''; vr.push([]); } else if (x !== '\r') c += x;
  }
  vr.at(-1).push(c.trim());
  const gl = vr[0], st = ['Časovni žig', 'Datum', 'Kraj', 'Disciplina', 'Razdalja med vrati', 'Število zavojev', 'Število voženj', 'Snežna podlaga', 'Vremenski pogoji', 'Naklonina', ...(X ? ['Počutje mentalno', 'Fizične težave', 'Zadovoljna s treningom'] : [])].map(n => gl.indexOf(n));
  if (st.includes(-1)) throw Error('Manjkajo stolpci.');
  const dan = s => { let m = s.match(/^(\d{4})-(\d\d)-(\d\d)/); if (m) return m[0]; m = s.match(/^(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/); return m ? `${m[3]}-${dva(m[2])}-${dva(m[1])}` : ''; };
  const l = s => s.split(/,\s*/).filter(Boolean);
  const zapisi = vr.slice(1).map(r => st.map(i => r[i] || '')).filter(r => dan(r[1]) && DISC.includes(r[3])).map(r => {
    const u = r[0].match(/(\d{1,2}):(\d\d)(?::(\d\d))?\s*$/), ts = `${dan(r[0]) || dan(r[1])} ${u ? `${dva(u[1])}:${u[2]}:${u[3] || '00'}` : '00:00:00'}`;
    return { id: 'c' + (ts + r[3]).replace(/\W/g, ''), ts, upd: ts, d: dan(r[1]), kraj: r[2].replace(/^M[tr]\. (?=Croce$)/, 'Monte '), disc: r[3], razd: r[4], zav: +r[5] || null, voz: +r[6] || null, sneg: X ? l(r[7]) : r[7], vreme: l(r[8]), nakl: l(r[9]), ...(X ? { poc: +r[10] || null, tez: r[11], zad: +r[12] || null } : {}), spr: [] };
  });
  if (!zapisi.length) throw Error('Ni zapisov.');
  return { zapisi };
}
/* Uvoz kopije: zapisi iz kopije, ki so bili tukaj izbrisani, se vrnejo. */
function obnovi(a, b, zdaj) {
  const im = new Set(a.map(r => r.id)), casi = new Set(ziv(a).map(r => r.ts + r.d + r.disc));
  b = b.filter(r => im.has(r.id) || !casi.has(r.ts + r.d + r.disc)); // isti vnos z drugo oznako
  const izb = new Set(a.filter(r => r.del).map(r => r.id));
  return zdruzi(a, b.map(r => (izb.has(r.id) && !r.del ? { ...r, upd: zdaj + '~' } : r))).map(r => (r.upd.endsWith('~') ? { ...r, upd: zdaj } : r));
}
g.Dnevnik = { X, besede, DISC, SNEG, VREME, NAKL, POLJA, iso, zig, datum, skupaj, prikaz, ziv, uredi, naDan, ocisti, spremeni, statistika, kraji, kraj, razdalja, mnoz, preberi, zdruzi, obnovi, izCsv };
})(typeof self !== 'undefined' ? self : globalThis);
if (typeof module !== 'undefined') module.exports = globalThis.Dnevnik || self.Dnevnik;
