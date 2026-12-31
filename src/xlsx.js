/* Izvoz v .xlsx brez zunanjih knjižnic. Spremenjene celice dobijo pravi Excelov komentar. */
(function (g) {
const D = g.Dnevnik;
const x = s => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const crc = b => { let c = ~0; for (const v of b) { c ^= v; for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xedb88320 : 0); } return ~c >>> 0; };
function zip(f) {
  const e = new TextEncoder(), out = [], cd = []; let o = 0, cl = 0;
  const h = (sig, a) => { const b = new DataView(new ArrayBuffer(a.reduce((s, [, n]) => s + n, 4))); b.setUint32(0, sig, true); let p = 4; for (const [v, n] of a) { n === 4 ? b.setUint32(p, v, true) : b.setUint16(p, v, true); p += n; } return new Uint8Array(b.buffer); };
  for (const k in f) {
    const n = e.encode(k), d = e.encode(f[k]), c = crc(d), com = [[20, 2], [0x800, 2], [0, 2], [0, 2], [0x5c21, 2], [c, 4], [d.length, 4], [d.length, 4], [n.length, 2], [0, 2]];
    const l = h(0x04034b50, com); out.push(l, n, d);
    const t = h(0x02014b50, [[20, 2], ...com, [0, 2], [0, 2], [0, 2], [0, 4], [o, 4]]); cd.push(t, n); cl += t.length + n.length; o += l.length + n.length + d.length;
  }
  const N = Object.keys(f).length;
  return new Blob([...out, ...cd, h(0x06054b50, [[0, 2], [0, 2], [N, 2], [N, 2], [cl, 4], [o, 4], [0, 2]])], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
const serija = s => { const [y, m, d, H = 0, M = 0, S = 0] = s.split(/[- :]/).map(Number); return Date.UTC(y, m - 1, d, H, M, S) / 864e5 + 25569; };
const cel = (r, c, v, st = 0) => { const a = 'ABCDEFGHIJKLMN'[c] + r; return v == null || v === '' ? `<c r="${a}" s="${st}"/>` : typeof v === 'number' ? `<c r="${a}" s="${st}"><v>${v}</v></c>` : `<c r="${a}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${x(v)}</t></is></c>`; };
const list = (vr, sir, rep = '') => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0">${rep ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' : ''}</sheetView></sheetViews><cols>${sir.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${vr.map((v, i) => `<row r="${i + 1}">${v}</row>`).join('')}</sheetData>${rep}</worksheet>`;
g.izvoziXlsx = function (vsi) {
  const z = D.uredi(vsi).reverse(), S = D.statistika(vsi), kom = [], vid = new Set();
  const gl = ['Časovni žig', 'Datum', 'Kraj', 'Disciplina', 'Razdalja med vrati', 'Število zavojev', 'Število voženj', 'Skupaj zavojev', 'Snežna podlaga', 'Vremenski pogoji', 'Naklonina', ...(D.X ? ['Počutje mentalno', 'Fizične težave', 'Zadovoljna s treningom'] : [])];
  const kol = { d: 1, kraj: 2, disc: 3, razd: 4, zav: 5, voz: 6, sneg: 8, vreme: 9, nakl: 10, ...(D.X ? { poc: 11, tez: 12, zad: 13 } : {}) };
  const vr = [gl.map((t, i) => cel(1, i, t, 1)).join('')];
  z.forEach((r, i) => {
    const n = i + 2, dv = vid.has(r.d); vid.add(r.d);
    vr.push([cel(n, 0, r.ts ? serija(r.ts) : '', dv ? 4 : 2), cel(n, 1, serija(r.d), 3), cel(n, 2, r.kraj), cel(n, 3, r.disc), cel(n, 4, /^[\d.]+$/.test(r.razd) ? +r.razd : r.razd, 5), cel(n, 5, r.zav), cel(n, 6, r.voz),
      cel(n, 7, D.skupaj(r)), cel(n, 8, D.besede(r.sneg)), cel(n, 9, r.vreme.join(', ')), cel(n, 10, r.nakl.join(', ')), ...(D.X ? [cel(n, 11, r.poc), cel(n, 12, r.tez), cel(n, 13, r.zad)] : [])].join(''));
    for (const f in kol) { const s = (r.spr || []).filter(q => q.f === f); if (s.length) kom.push({ n, c: kol[f], t: s.map(q => `Spremenjeno ${D.datum(q.t.slice(0, 10))} ob ${q.t.slice(11, 16)}\nPrej: ${D.prikaz(f, q.p)}\nZdaj: ${D.prikaz(f, q.n)}`).join('\n\n') }); }
  });
  const st = []; const v = (a, b, p) => { const n = st.length + 1; st.push(cel(n, 0, a, b === undefined ? 1 : 0) + (b === undefined ? cel(n, 1, '', 1) + cel(n, 2, '', 1) : cel(n, 1, b) + (p === undefined ? '' : cel(n, 2, p / 100, 6)))); };
  v('Pregled'); v('Dnevi', S.dni); v('Treningi', S.treningi); v('Dnevi počitka', S.prosto); v('Vožnje', S.voznje); v('Zavoji', S.zavoji);
  if (D.X) { v('Počutje mentalno, povprečje', +S.poc.p.toFixed(2)); v('Zadovoljstvo, povprečje', +S.zad.p.toFixed(2)); v('Fizične težave (DA)', S.tez); }
  for (const [t, k] of [['Zavoji po disciplini', 'disc'], ['Vremenski pogoji', 'vreme'], ['Naklonina (brez FREE SKI)', 'nakl'], ['Snežna podlaga', 'sneg']]) { st.push(''); v(t); S[k].v.forEach(q => v(q.k, q.n, q.p)); }
  const ns = 'xmlns="http://schemas.openxmlformats.org/', O = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', glava = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', T = 'application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const f = {
    '[Content_Types].xml': `${glava}<Types ${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="vml" ContentType="application/vnd.openxmlformats-officedocument.vmlDrawing"/><Override PartName="/xl/workbook.xml" ContentType="${T}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="${T}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${T}styles+xml"/>${kom.length ? `<Override PartName="/xl/comments1.xml" ContentType="${T}comments+xml"/>` : ''}</Types>`,
    '_rels/.rels': `${glava}<Relationships ${ns}package/2006/relationships"><Relationship Id="r1" Type="${O}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${glava}<workbook ${ns}spreadsheetml/2006/main" xmlns:r="${O}"><sheets><sheet name="Treningi" sheetId="1" r:id="r1"/><sheet name="Statistika" sheetId="2" r:id="r2"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${glava}<Relationships ${ns}package/2006/relationships"><Relationship Id="r1" Type="${O}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="r2" Type="${O}/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="r3" Type="${O}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${glava}<styleSheet ${ns}spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="d\\.\\ m\\.\\ yyyy\\ h:mm:ss"/><numFmt numFmtId="165" formatCode="d\\.\\ m\\.\\ yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF102A43"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFD966"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="7"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1"/><xf numFmtId="164" applyNumberFormat="1"/><xf numFmtId="165" applyNumberFormat="1"/><xf numFmtId="164" fillId="3" applyNumberFormat="1" applyFill="1"/><xf applyAlignment="1"><alignment horizontal="right"/></xf><xf numFmtId="10" applyNumberFormat="1"/></cellXfs></styleSheet>`,
    'xl/worksheets/sheet1.xml': list(vr, [19, 12, 16, 12, 18, 16, 15, 16, 16, 18, 19, 18, 15, 24], `<autoFilter ref="A1:${D.X ? 'N' : 'K'}${vr.length}"/>` + (kom.length ? '<legacyDrawing r:id="r2"/>' : '')),
    'xl/worksheets/sheet2.xml': list(st, [30, 12, 12]),
  };
  if (kom.length) {
    f['xl/worksheets/_rels/sheet1.xml.rels'] = `${glava}<Relationships ${ns}package/2006/relationships"><Relationship Id="r1" Type="${O}/comments" Target="../comments1.xml"/><Relationship Id="r2" Type="${O}/vmlDrawing" Target="../drawings/vmlDrawing1.vml"/></Relationships>`;
    f['xl/comments1.xml'] = `${glava}<comments ${ns}spreadsheetml/2006/main"><authors><author>Dnevnik treningov</author></authors><commentList>${kom.map(k => `<comment ref="${'ABCDEFGHIJKLMN'[k.c]}${k.n}" authorId="0"><text><r><t xml:space="preserve">${x(k.t)}</t></r></text></comment>`).join('')}</commentList></comments>`;
    f['xl/drawings/vmlDrawing1.vml'] = `<xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><v:shapetype id="t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"/>${kom.map((k, i) => `<v:shape id="k${i}" type="#t202" style="position:absolute;visibility:hidden" fillcolor="#ffffe1" o:insetmode="auto"><v:fill color2="#ffffe1"/><v:textbox/><x:ClientData ObjectType="Note"><x:Anchor>${k.c + 1},10,${k.n - 1},4,${k.c + 3},60,${k.n + 4},4</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>${k.n - 1}</x:Row><x:Column>${k.c}</x:Column></x:ClientData></v:shape>`).join('')}</xml>`;
  }
  return zip(f);
};
})(typeof self !== 'undefined' ? self : globalThis);
