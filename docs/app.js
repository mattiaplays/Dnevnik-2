{
const D = self.Dnevnik, APP = self.APP, KLJUC = APP.kljuc + '-treningov-v1', OSN = APP.kljuc + '-osnutek', PRED = !!self.SEME;
const $ = s => document.querySelector(s), vista = $('#vista'), glava = $('#glava');
const e = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const st = n => n.toLocaleString('sl-SI', { useGrouping: 'always' }), pc = n => n.toLocaleString('sl-SI', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' %';
const O = { t: ['trening', 'treninga', 'treningi', 'treningov'], d: ['dan', 'dneva', 'dnevi', 'dni'], z: ['zavoj', 'zavoja', 'zavoji', 'zavojev'], v: ['vožnja', 'vožnji', 'vožnje', 'voženj'], p: ['zapis', 'zapisa', 'zapisi', 'zapisov'] };
const ko = (n, o) => `${st(n)} ${D.mnoz(n, O[o])}`;
const dt = (d, o) => new Date(d + 'T12:00').toLocaleDateString('sl-SI', o);
const IK = { plus: 'M12 5v14M5 12h14', graf: 'M4 20V10M10 20V4M16 20v-7M21 20H3', baza: 'M4 5h16v14H4zM4 10h16M4 15h16M10 5v14', nazaj: 'M15 5l-7 7 7 7', dol: 'M6 9l6 6 6-6' };
const ik = k => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${IK[k]}"/></svg>`;
const utc = () => new Date().toISOString();
const poti = f => { try { return f(); } catch { return null; } };

/* shramba */
let zapisi = [], shrani_ok = true;
{
  const s = poti(() => JSON.parse(localStorage.getItem(KLJUC)));
  zapisi = s ? s.zapisi : PRED ? D.preberi(self.SEME) : [];
}
function shrani(tiho) {
  try { localStorage.setItem(KLJUC, JSON.stringify({ v: 1, zapisi })); shrani_ok = true; } catch { shrani_ok = false; }
  if (!tiho) self.Aplikacija.obShranjevanju?.();
  return shrani_ok;
}
addEventListener('storage', q => { if (q.key === KLJUC && q.newValue) { zapisi = JSON.parse(q.newValue).zapisi; osveziPogled(); } });
poti(() => navigator.storage.persist().catch(() => 0));
/* skupni dnevnik: 'pisec' vnaša, 'bralec' samo gleda, '' = še ni prijave */
let vloga = APP.skupni ? poti(() => JSON.parse(localStorage.getItem(APP.kljuc + '-sinhro')).vloga) || '' : 'pisec';
const najdi = id => zapisi.find(r => r.id === id && !r.del);

/* pomožno */
let tT;
function toast(t, gumb, f) {
  const d = document.createElement('div'), s = document.createElement('span'); s.textContent = t; d.append(s);
  if (gumb) { const b = document.createElement('button'); b.textContent = gumb; b.onclick = () => { $('#toast').replaceChildren(); f(); }; d.append(b); }
  $('#toast').replaceChildren(d); clearTimeout(tT); tT = setTimeout(() => $('#toast').replaceChildren(), gumb ? 9000 : 4000);
}
const sklad = [];
const pot = () => location.hash.slice(1) || 'domov';
const pojdi = h => { if (pot() === h) risi(); else location.hash = h; };
/* zamenja trenutni pogled, da gumb nazaj ne vodi v že končan obrazec */
const zamenjaj = h => { sklad[sklad.length - 1] = h; try { history.replaceState(null, '', '#' + h); risi(); } catch { sklad.pop(); pojdi(h); } };
const vrhStrani = (t, naz) => { glava.innerHTML = `<button aria-label="Nazaj" data-h="${naz}">${ik('nazaj')}</button><h1>${e(t)}</h1>`; };
let nal = null;
if (self.claude?.use) self.claude.use('downloads').then(x => (nal = x), () => 0);
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
async function prenesi(blob, ime) {
  try {
    if (PRED && self.claude?.use) { nal = nal || await self.claude.use('downloads'); if (!nal) { toast('V tem predogledu prenos ni na voljo.'); return false; } await nal.save({ filename: ime, data: blob }); return true; }
    const f = new File([blob], ime, { type: blob.type });
    /* Chrome ne dovoli deljenja .json in .xlsx, zato deljenje samo na iPhonu in iPadu, drugje navaden prenos */
    if (IOS && navigator.canShare?.({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; } catch (x) { if (x.name === 'AbortError') return false; }
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = ime; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
    toast(IOS ? 'Datoteka je v aplikaciji Datoteke.' : 'Datoteka je v mapi Prenosi.'); return true;
  } catch { toast('Datoteka ni bila shranjena.'); return false; }
}
const izvozi = () => prenesi(self.izvoziXlsx(zapisi), `${APP.kljuc === 'dnevnik' ? 'dnevnik-treningov' : e(APP.ime).toLowerCase().replace(/\W+/g, '-')}-${D.iso(new Date())}.xlsx`);
const kopija = () => prenesi(new Blob([JSON.stringify({ app: 'dnevnik-treningov', v: 1, zapisi })], { type: 'application/json' }), `${APP.kljuc}-kopija-${D.iso(new Date())}.json`);

/* pogledi */
const P = {};
P.domov = () => {
  glava.innerHTML = '';
  if (!vloga) { vista.innerHTML = `<img class="logo" alt="Aleš Sever" src="${self.LOGO}"><h1>${e(APP.ime)}</h1><p class="pred" id="sin"></p><section class="blok prij" id="sinb"></section>`; return kaziSin(); }
  const S = D.statistika(zapisi), z = D.uredi(zapisi)[0];
  vista.innerHTML = `<img class="logo" alt="Aleš Sever" src="${self.LOGO}"><h1>${e(APP.ime)}</h1>
  <p class="stanje">${z ? 'Zadnji vnos: ' + e(`${dt(z.d, { day: 'numeric', month: 'long' })}, ${z.disc}, ${z.kraj}`) : 'Dnevnik je še prazen.'}</p>
  ${vloga === 'bralec' ? '' : `<button class="velik prvi" data-h="vnos">${ik('plus')}<span>Vnesi nov trening</span></button>`}
  <button class="velik" data-h="grafi">${ik('graf')}<span>Grafi<small>${ko(S.dni, 'd')} na smučeh, ${ko(S.zavoji, 'z')}</small></span></button>
  <button class="velik" data-h="baza">${ik('baza')}<span>Baza podatkov<small>${ko(D.ziv(zapisi).length, 'p')}</small></span></button>
  <button class="tiho" data-h="podatki">Izvoz in upravljanje podatkov</button>
  <p class="pred" id="sin"></p>
  ${PRED ? '<p class="pred">Predogled: spremembe ostanejo samo v tem brskalniku.</p>' : ''}`;
  kaziSin();
};

const OCENE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const PRAZEN = () => ({ d: D.iso(new Date()), kraj: '', disc: '', razd: '', zav: null, voz: null, sneg: D.X ? [] : '', vreme: [], nakl: [], ...(D.X ? { poc: null, tez: '', zad: null } : {}) });
P.vnos = () => obrazec(null);
P.uredi = id => { const r = najdi(id); r ? obrazec(r) : zamenjaj('baza'); };
function obrazec(star) {
  vrhStrani(star ? 'Uredi trening' : 'Nov trening', star ? 'zapis-' + star.id : 'domov');
  const osn = !star && poti(() => JSON.parse(localStorage.getItem(OSN))), danes = D.iso(new Date());
  const r = star ? { ...PRAZEN(), ...star, vreme: [...star.vreme], nakl: [...star.nakl], sneg: D.X ? [...star.sneg] : star.sneg } : { ...PRAZEN(), ...(osn && osn.dan === danes ? osn.r : {}) };
  const [ra = '', rb = ''] = r.razd.split('-');
  const izb = (f, vse, k, c = '') => `<div class="izb ${c}" style="--k:${k}" data-f="${f}">${vse.map(v => `<button type="button" value="${v}">${v}</button>`).join('')}</div>`;
  vista.innerHTML = `<form id="ob" novalidate autocomplete="off">
  <div class="polje"><label for="f-d">Datum</label><input class="vnos" type="date" id="f-d" value="${r.d}" required><p class="sec" id="dan" style="margin-top:6px"></p><div id="podv"></div></div>
  <div class="polje"><label for="f-kraj">Kraj</label><div class="kombi"><input class="vnos" id="f-kraj" value="${e(r.kraj)}" placeholder="Izberi ali vpiši kraj" role="combobox" aria-expanded="false" aria-controls="kraji" autocapitalize="words" enterkeyhint="done"><button type="button" aria-label="Pokaži kraje" id="kr-g">${ik('dol')}</button><ul id="kraji" role="listbox" hidden></ul></div><p class="napaka" id="n-kraj" hidden>Vpiši kraj.</p></div>
  <fieldset class="polje"><legend>Disciplina</legend>${izb('disc', D.DISC, 3)}<p class="napaka" id="n-disc" hidden>Izberi disciplino.</p></fieldset>
  <div id="smuk">
  <fieldset class="polje"><legend>Razdalja med vrati <span class="ne">(m)</span></legend><div class="dvoje"><label for="f-ra"><span>Od</span><input class="vnos" id="f-ra" inputmode="decimal" maxlength="4" value="${e(ra)}"></label><label for="f-rb"><span>Do (po želji)</span><input class="vnos" id="f-rb" inputmode="decimal" maxlength="4" value="${e(rb)}"></label></div></fieldset>
  <div class="polje"><label for="f-zav">Število zavojev <span class="ne">(na vožnjo)</span></label><input class="vnos" id="f-zav" inputmode="numeric" maxlength="3" value="${r.zav ?? ''}"></div>
  <fieldset class="polje"><legend>Število voženj</legend>${izb('voz', Array.from({ length: D.X ? 28 : 20 }, (_, i) => i + 1), 7, 'st')}</fieldset>
  <fieldset class="polje"><legend>Snežna podlaga${D.X ? ' <span class="ne vh">Izbereš lahko več možnosti</span>' : ''}</legend>${izb('sneg', D.SNEG, 2, D.X ? 'vec' : '')}</fieldset>
  <fieldset class="polje"><legend>Vremenski pogoji <span class="ne vh">Izbereš lahko več možnosti</span></legend>${izb('vreme', D.VREME, 2, 'vec')}</fieldset>
  <fieldset class="polje"><legend>Naklonina <span class="ne vh">Izbereš lahko več možnosti</span></legend>${izb('nakl', D.NAKL, 2, 'vec')}</fieldset>
  </div>
  ${D.X ? `<fieldset class="polje"><legend>Počutje mentalno <span class="ne">(1 slabo, 10 odlično)</span></legend>${izb('poc', OCENE, 5, 'st')}</fieldset>
  <fieldset class="polje"><legend>Fizične težave</legend>${izb('tez', ['NE', 'DA'], 2)}</fieldset>
  <fieldset class="polje" id="zadp"><legend>Zadovoljstvo s treningom <span class="ne">(1 slabo, 10 odlično)</span></legend>${izb('zad', OCENE, 5, 'st')}</fieldset>` : ''}
  <div class="dno"><div id="sk"></div><button class="gumb rdec">${star ? 'Shrani popravke' : 'Shrani'}</button></div></form>`;
  const ob = $('#ob'), F = i => $('#f-' + i), ul = $('#kraji');
  const osvezi = () => {
    ob.querySelectorAll('.izb button').forEach(b => { const f = b.parentNode.dataset.f, v = r[f]; b.setAttribute('aria-pressed', Array.isArray(v) ? v.includes(b.value) : String(v ?? '') === b.value); });
    const off = r.disc === 'DAY OFF', isti = r.d ? D.naDan(zapisi, r.d, star?.id) : [], tr = isti.filter(q => q.disc !== 'DAY OFF');
    $('#smuk').hidden = off; if (D.X) $('#zadp').hidden = off;
    $('#dan').textContent = r.d ? dt(r.d, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : 'Izberi datum.';
    $('#podv').innerHTML = !isti.length ? '' : `<div class="opoz" role="status"><b>Na ta dan je že ${isti.length === 1 ? 'en vnos' : ko(isti.length, 'p')}</b>${isti.map(q => e(`${q.disc}, ${q.kraj}${q.disc === 'DAY OFF' ? '' : ', ' + ko(D.skupaj(q), 'z')}`)).join('<br>')}<br>${off ? (tr.length ? 'Dan ostane štet kot dan na smučeh.' : 'Dan počitka bo štet enkrat.') : tr.length ? 'Trening lahko shraniš, dan bo štet samo enkrat.' : 'Dan bo štet kot dan na smučeh in ne več kot počitek.'}</div>`;
    const s = D.skupaj(r);
    $('#sk').innerHTML = off ? '<strong>Dan počitka</strong>' : `<strong class="num">${s ? st(s) : '–'}</strong><span class="sec">${s ? `${r.zav} × ${r.voz} zavojev` : 'Skupaj zavojev'}</span>`;
    if (!star) poti(() => localStorage.setItem(OSN, JSON.stringify({ dan: danes, r })));
  };
  const cifre = i => (i.value = i.value.replace(/\D/g, ''));
  F('d').oninput = () => { r.d = F('d').value; osvezi(); };
  F('ra').oninput = F('rb').oninput = q => { q.target.value = q.target.value.replace(/,/g, '.').replace(/[^\d.]/g, '').replace(/(\..*)\./, '$1'); r.razd = D.razdalja(F('ra').value, F('rb').value); osvezi(); };
  F('zav').oninput = () => { cifre(F('zav')); r.zav = +F('zav').value || null; osvezi(); };
  ob.onclick = q => {
    const b = q.target.closest('.izb button'); if (!b) return;
    const f = b.parentNode.dataset.f, st1 = /^(voz|poc|zad)$/.test(f), v = st1 ? +b.value : b.value;
    if (Array.isArray(r[f])) { const vse = { vreme: D.VREME, nakl: D.NAKL, sneg: D.SNEG }[f], ima = r[f].includes(v); r[f] = vse.filter(k => (k === v ? !ima : r[f].includes(k))); }
    else r[f] = r[f] === v && f !== 'disc' ? (st1 ? null : '') : v;
    if (f === 'disc') $('#n-disc').hidden = true;
    osvezi();
  };
  /* tendina krajev */
  let ak = -1;
  const zapri = () => { if (!ul.isConnected) return; ul.hidden = true; ak = -1; F('kraj').setAttribute('aria-expanded', false); F('kraj').removeAttribute('aria-activedescendant'); };
  const odpri = vsi => {
    const t = F('kraj').value.trim().toLocaleLowerCase('sl'), k = D.kraji(zapisi).filter(x => vsi || x.toLocaleLowerCase('sl').includes(t)); ak = -1;
    ul.innerHTML = k.map((x, i) => `<li role="option" id="kr-${i}" aria-selected="false">${e(x)}</li>`).join(''); ul.hidden = !k.length; F('kraj').setAttribute('aria-expanded', !ul.hidden);
  };
  const vzemi = t => { F('kraj').value = r.kraj = t; $('#n-kraj').hidden = true; zapri(); osvezi(); };
  F('kraj').onfocus = () => odpri(true);
  F('kraj').oninput = () => { r.kraj = F('kraj').value; $('#n-kraj').hidden = true; odpri(false); osvezi(); };
  F('kraj').onblur = () => setTimeout(zapri, 180);
  F('kraj').onkeydown = q => {
    const l = [...ul.children];
    if ((q.key === 'ArrowDown' || q.key === 'ArrowUp')) { q.preventDefault(); if (ul.hidden) return odpri(true); ak = (ak + (q.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length; l.forEach((x, i) => x.setAttribute('aria-selected', i === ak)); l[ak].scrollIntoView({ block: 'nearest' }); F('kraj').setAttribute('aria-activedescendant', 'kr-' + ak); }
    else if (q.key === 'Enter') { q.preventDefault(); if (ak >= 0) vzemi(l[ak].textContent); else { zapri(); F('kraj').blur(); } }
    else if (q.key === 'Escape') zapri();
  };
  $('#kr-g').onpointerdown = q => { q.preventDefault(); ul.hidden ? odpri(true) : zapri(); };
  $('#kr-g').onclick = q => { if (!q.detail) ul.hidden ? odpri(true) : zapri(); };
  ul.onpointerdown = q => q.preventDefault();
  ul.onclick = q => { const l = q.target.closest('li'); if (l) { vzemi(l.textContent); F('kraj').blur(); } };
  ob.onsubmit = q => {
    q.preventDefault();
    r.kraj = D.kraj(zapisi, r.kraj);
    $('#n-kraj').hidden = !!r.kraj; $('#n-disc').hidden = !!r.disc;
    const slab = !r.d ? F('d') : !r.kraj ? F('kraj') : !r.disc ? ob.querySelector('[data-f=disc]') : null;
    if (slab) { slab.scrollIntoView({ block: 'center' }); toast('Manjka obvezen podatek.'); return; }
    const zdaj = D.zig(new Date());
    if (star) {
      const osnova = najdi(star.id) || star, popr = Object.fromEntries(Object.keys(D.POLJA).filter(f => JSON.stringify(r[f]) !== JSON.stringify(star[f])).map(f => [f, r[f]]));
      const n = D.spremeni(osnova, { ...osnova, ...popr }, zdaj, utc()); if (!n) { toast('Ni sprememb.'); glava.querySelector('button').click(); return; }
      zapisi = zapisi.map(z => (z.id === star.id ? n : z)); const ok = shrani(); glava.querySelector('button').click(); toast(ok ? 'Popravki so shranjeni.' : SLABO);
    } else {
      const n = D.ocisti({ ...r, id: 'z' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), ts: zdaj, upd: utc(), spr: [] });
      zapisi = [...zapisi, n]; const ok = shrani(); poti(() => localStorage.removeItem(OSN)); zamenjaj('domov');
      toast(ok ? `Shranjeno: ${n.disc}, ${n.kraj}` : SLABO, 'Poglej', () => pojdi('zapis-' + n.id));
    }
  };
  osvezi();
}
const SLABO = 'Brskalnik ne dovoli trajnega shranjevanja. Podatki veljajo do zaprtja strani.';

const krog = (q, i, a0, a1) => {
  if (a1 - a0 > .9999) a1 = a0 + .9999;
  const t = (a, r) => `${(100 + r * Math.sin(a * 2 * Math.PI)).toFixed(2)} ${(100 - r * Math.cos(a * 2 * Math.PI)).toFixed(2)}`, v = a1 - a0 > .5 ? 1 : 0;
  return `<path data-i="${i}" fill="var(--c${i + 1})" stroke="#fff" stroke-width="2" d="M${t(a0, 96)}A96 96 0 ${v} 1 ${t(a1, 96)}L${t(a1, 58)}A58 58 0 ${v} 0 ${t(a0, 58)}Z"><title>${q.k}: ${pc(q.p)}</title></path>`;
};
P.grafi = () => {
  vrhStrani('Grafi', 'domov');
  const S = D.statistika(zapisi);
  if (!S.treningi) return prazno();
  const G = [['disc', 'Zavoji po disciplini', 'zavojev', q => ko(q.n, 'z')], ['vreme', 'Vremenski pogoji', 'odgovorov', q => ko(q.n, 't')], ['nakl', 'Naklonina', 'odgovorov', q => ko(q.n, 't')], ['sneg', 'Snežna podlaga', 'odgovorov', q => ko(q.n, 't')]];
  const kdaj = S.vec.map(d => dt(d, { day: 'numeric', month: 'numeric' })).join(', ');
  vista.innerHTML = `<section class="kpi"><div><div class="v num">${S.dni}</div><span>${D.mnoz(S.dni, O.d)} na smučeh</span></div>
  <dl class="num"><div><dt>Treningi</dt><dd>${st(S.treningi)}</dd></div><div><dt>Dnevi počitka</dt><dd>${st(S.prosto)}</dd></div><div><dt>Vožnje</dt><dd>${st(S.voznje)}</dd></div><div><dt>Zavoji</dt><dd>${st(S.zavoji)}</dd></div></dl>
  ${S.vec.length ? `<p>Dnevi z več treningi (šteti enkrat): ${kdaj}</p>` : ''}</section>
  <div class="grafi">${G.map(([k, t, , f]) => { let a = 0; return `<section class="graf" data-g="${k}"><h2>${t}</h2>${k === 'nakl' ? '<p class="sec">Brez treningov FREE SKI</p>' : ''}<div><svg viewBox="0 0 200 200" role="img" aria-label="${t}">${S[k].v.map((q, i) => { const a0 = a; a += q.p / 100; return q.n ? krog(q, i, a0, a) : ''; }).join('')}<text x="100" y="101" text-anchor="middle" font-size="30" font-weight="700" fill="#12202e"></text><text x="100" y="124" text-anchor="middle" font-size="16" fill="#52667a"></text></svg>
  <ul>${S[k].v.map((q, i) => `<li class="${q.n ? '' : 'nic'}" style="--b:var(--c${i + 1})"><button data-i="${i}" aria-pressed="false" ${q.n ? '' : 'disabled'}><i></i><span>${q.k}</span><b>${pc(q.p)}</b><small>${f(q)}</small></button></li>`).join('')}</ul></div></section>`; }).join('')}</div>
  ${D.X ? `<section class="graf pov"><h2>Počutje in zadovoljstvo</h2>${[['Počutje mentalno', S.poc], ['Zadovoljstvo s treningom', S.zad]].map(([t, q]) => `<div class="mer"><span>${t}</span><b class="num">${q.p.toLocaleString('sl-SI', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} / 10</b><i><u style="width:${q.p * 10}%"></u></i><small>Povprečje, število ocen: ${q.n}</small></div>`).join('')}<p style="margin-top:14px">Fizične težave: <b>${st(S.tez)}</b> od ${ko(D.ziv(zapisi).length, 'p')}</p></section>` : ''}
  <p class="sec" style="margin-top:14px">${D.X ? 'Pri podlagi, vremenu in naklonini' : 'Pri vremenu in naklonini'} ima lahko en trening več odgovorov, zato so odstotki izračunani na vse izbrane odgovore.</p>`;
  vista.querySelectorAll('.graf[data-g]').forEach(g => {
    const k = g.dataset.g, m = G.find(x => x[0] === k), [a, b] = g.querySelectorAll('text'); let iz = -1;
    const kazi = i => { iz = i; const q = S[k].v[i]; g.classList.toggle('sel', i >= 0); g.querySelectorAll('path').forEach(p => p.classList.toggle('on', +p.dataset.i === i)); g.querySelectorAll('button').forEach(p => p.setAttribute('aria-pressed', +p.dataset.i === i)); a.textContent = q ? pc(q.p) : st(S[k].sk); b.textContent = q ? q.k : m[2]; };
    g.onclick = q => { const t = q.target.closest('[data-i]'); if (t) kazi(+t.dataset.i === iz ? -1 : +t.dataset.i); }; kazi(-1);
  });
};

let filt = 'Vse', naj = true;
const prazno = () => (vista.innerHTML = `<div class="prazno"><h2>Ni še treningov</h2><p class="sec">${vloga === 'bralec' ? 'Ko bo vnesen prvi trening, se prikaže tukaj.' : 'Ko vneseš prvi trening, se prikaže tukaj.'}</p>${vloga === 'bralec' ? '' : '<button class="gumb rdec" data-h="vnos">Vnesi nov trening</button>'}</div>`);
P.baza = () => {
  vrhStrani('Baza podatkov', 'domov');
  let z = D.uredi(zapisi); if (!z.length) return prazno();
  const upor = ['Vse', ...D.DISC.filter(d => z.some(r => r.disc === d))]; if (!upor.includes(filt)) filt = 'Vse';
  const dvoj = r => D.naDan(zapisi, r.d).length;
  if (filt !== 'Vse') z = z.filter(r => r.disc === filt); if (!naj) z.reverse();
  const mes = new Map(); z.forEach(r => { const m = r.d.slice(0, 7); mes.has(m) || mes.set(m, []); mes.get(m).push(r); });
  const T = [['Časovni žig'], ['Datum', 'd'], ['Kraj', 'kraj'], ['Disciplina', 'disc'], ['Razdalja med vrati', 'razd', 1], ['Število zavojev', 'zav', 1], ['Število voženj', 'voz', 1], ['Skupaj zavojev', '', 1], ['Snežna podlaga', 'sneg'], ['Vremenski pogoji', 'vreme'], ['Naklonina', 'nakl'], ...(D.X ? [['Počutje mentalno', 'poc', 1], ['Fizične težave', 'tez'], ['Zadovoljstvo', 'zad', 1]] : [])];
  const opis = r => (r.spr || []).length;
  vista.innerHTML = `<div class="filtri">${upor.map(k => `<button data-k="${k}" aria-pressed="${k === filt}">${k}</button>`).join('')}</div>
  <div class="vrh"><span class="sec">${ko(z.length, 'p')}</span><button id="red">${naj ? 'Najprej novejši' : 'Najprej starejši'}</button></div>
  <div class="kartice">${[...mes].map(([m, l]) => `<div class="mesec"><h2>${e(dt(m + '-01', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase()))}</h2><span class="sec num">${ko(l.reduce((a, r) => a + D.skupaj(r), 0), 'z')}</span></div><div class="seznam">${l.map(r => {
    const off = r.disc === 'DAY OFF', zn = (dvoj(r) > 1 ? `<span class="zn">${ko(dvoj(r), 'p')} ta dan</span> ` : '') + (opis(r) ? '<span class="zn s">Spremenjeno</span>' : '');
    return `<button class="vr ${off ? 'off' : ''}" data-h="zapis-${r.id}"><span class="dan">${+r.d.slice(8)}.<small>${dt(r.d, { weekday: 'short' })}</small></span><span><span class="t">${e(r.disc)}</span>, ${e(r.kraj)}${off ? '' : `<span class="p" style="display:block">${e([r.razd && r.razd + ' m', r.zav && r.voz && `${r.zav} × ${r.voz}`, D.besede(r.sneg), r.vreme.join(', '), r.nakl.join(', ')].filter(Boolean).join(' · '))}</span>`}${zn ? `<span style="display:block;margin-top:3px">${zn}</span>` : ''}</span><span class="z num">${off ? '' : st(D.skupaj(r)) + '<small>zavojev</small>'}</span></button>`; }).join('')}</div>`).join('')}</div>
  <div class="tab"><table><thead><tr>${T.map(t => `<th class="${t[2] ? 'd' : ''}">${t[0]}</th>`).join('')}</tr></thead><tbody>${z.map(r => `<tr data-h="zapis-${r.id}">${T.map(([t, f, d], i) => {
    const s = f && (r.spr || []).filter(q => q.f === f), v = i === 0 ? (r.ts ? D.datum(r.ts.slice(0, 10)) + ' ' + r.ts.slice(11) : '') : t === 'Skupaj zavojev' ? D.skupaj(r) : f === 'd' ? `<button style="all:unset;cursor:pointer" data-h="zapis-${r.id}">${D.datum(r.d)}</button>` : null;
    return `<td class="${d ? 'd' : ''} ${s && s.length ? 'sp' : ''} ${i === 1 && dvoj(r) > 1 ? 'dv' : ''}" ${s && s.length ? `title="${e(s.map(q => komT(q)).join('\n'))}"` : i === 1 && dvoj(r) > 1 ? `title="${ko(dvoj(r), 'p')} ta dan"` : ''}>${v ?? e([].concat(r[f] ?? '').join(', '))}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`;
  $('.filtri').onclick = q => { const b = q.target.closest('button'); if (b) { filt = b.dataset.k; P.baza(); } };
  $('#red').onclick = () => { naj = !naj; P.baza(); };
};
const komT = q => `Spremenjeno ${D.datum(q.t.slice(0, 10))} ob ${q.t.slice(11, 16)}. Prej: ${D.prikaz(q.f, q.p)}. Zdaj: ${D.prikaz(q.f, q.n)}.`;
const vrstice = (r, kom) => {
  const off = r.disc === 'DAY OFF', V = ['d', 'kraj', 'disc', ...(off ? [] : ['razd', 'zav', 'voz', 'sk', 'sneg', 'vreme', 'nakl']), ...(D.X ? ['poc', 'tez', ...(off ? [] : ['zad'])] : [])];
  if (kom) for (const f in D.POLJA) if (!V.includes(f) && (r.spr || []).some(q => q.f === f)) V.push(f);
  return `<dl class="zapis">${V.map(f => { const s = kom ? (r.spr || []).filter(q => q.f === f) : [], v = f === 'sk' ? st(D.skupaj(r)) : f === 'd' ? dt(r.d, { weekday: 'long', day: 'numeric', month: 'numeric', year: 'numeric' }) : f === 'razd' && r.razd ? r.razd + ' m' : [].concat(r[f] ?? '').join(', ') || '–';
    return `<div><dt>${f === 'sk' ? 'Skupaj zavojev' : D.POLJA[f]}</dt><dd>${e(v)}</dd>${s.map(q => `<div class="kom">${e(komT(q)).replace(/(Prej|Zdaj): /g, "<br>$1: ")}</div>`).join('')}</div>`; }).join('')}</dl>`;
};
P.zapis = id => {
  const r = najdi(id); if (!r) return zamenjaj('baza');
  vrhStrani(r.disc === 'DAY OFF' ? 'Dan počitka' : 'Trening', 'baza');
  const isti = D.naDan(zapisi, r.d, id);
  vista.innerHTML = `${isti.length ? `<div class="opoz" style="margin:0 0 14px"><b>Na ta dan ${isti.length === 1 ? 'je še en vnos' : 'je še več vnosov'}</b>${isti.map(q => e(q.disc + ', ' + q.kraj)).join('<br>')}</div>` : ''}${vrstice(r, true)}
  <p class="sec" style="margin:0 2px 16px">Prvič vneseno ${r.ts ? D.datum(r.ts.slice(0, 10)) + ' ob ' + r.ts.slice(11, 16) : ''}</p>
  ${vloga === 'bralec' ? '' : `<div class="gumbi"><button class="gumb glavni" data-h="uredi-${id}">Uredi</button><button class="gumb obrob" data-h="brisi-${id}">Izbriši …</button></div>`}`;
};
const koraki = (n, vseh) => `<div class="koraki" role="img" aria-label="Korak ${n} od ${vseh}">${Array.from({ length: vseh }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div>`;
P.brisi = (id, k = 1) => {
  const r = najdi(id); if (!r) return zamenjaj('baza');
  vrhStrani('Izbriši trening', 'zapis-' + id);
  if (k === 1) {
    vista.innerHTML = `${koraki(1, 2)}<h2 style="margin-bottom:12px">Ali je to pravi trening?</h2>${vrstice(r)}<label class="kljuk" for="ra"><input type="checkbox" id="ra"> Da, izbrisati želim ta trening</label><div class="gumbi" style="margin-top:12px"><button class="gumb glavni" id="na" disabled>Naprej</button><button class="gumb" id="ne">Prekliči</button></div>`;
    $('#ra').onchange = () => ($('#na').disabled = !$('#ra').checked); $('#na').onclick = () => { P.brisi(id, 2); scrollTo(0, 0); };
  } else {
    vista.innerHTML = `${koraki(2, 2)}<h2 style="margin-bottom:8px">Zadnja potrditev</h2><p style="margin-bottom:18px">${e(`${D.datum(r.d)}, ${r.disc}, ${r.kraj}`)} bo izbrisan iz baze in iz grafov.</p><div class="gumbi"><button class="gumb rdec drzi" id="dr"><i></i><span>Drži 2 sekundi za izbris</span></button><button class="gumb" id="ne">Prekliči</button></div>`;
    const b = $('#dr'); let t; const za = () => { if (t) return; b.classList.add('on'); t = setTimeout(kon, 2000); }, ne = () => { clearTimeout(t); t = 0; b.classList.remove('on'); };
    const kon = () => { const z = utc(); zapisi = zapisi.map(q => (q.id === id ? { ...q, del: z, upd: z } : q)); shrani(); zamenjaj('baza');
      toast('Trening je izbrisan.', 'Razveljavi', () => { zapisi = zapisi.map(q => { if (q.id !== id) return q; const { del, ...o } = q; return { ...o, upd: utc() }; }); shrani(); risi(); }); };
    b.onpointerdown = za; b.onpointerup = b.onpointerleave = b.onpointercancel = b.onblur = b.onkeyup = ne; b.oncontextmenu = q => q.preventDefault(); b.onkeydown = q => { if (q.key === 'Enter' || q.key === ' ') { q.preventDefault(); za(); } };
  }
  $('#ne').onclick = () => glava.querySelector('button').click();
};
const beriDat = t => (/^\s*\{/.test(t) ? JSON.parse(t) : D.izCsv(t));
P.podatki = () => {
  vrhStrani('Izvoz in podatki', 'domov');
  const n = D.ziv(zapisi).length;
  vista.innerHTML = `${self.FB_CONFIG ? '<section class="blok" id="sinb"></section>' : ''}<section class="blok"><h2>Izvoz v preglednico</h2><p class="sec">Datoteka za Excel ali Google Preglednice z vsemi zapisi, statistiko in komentarji na popravljenih celicah.</p><button class="gumb glavni" id="iz" ${n ? '' : 'disabled'}>Izvozi ${ko(n, 'p')}</button></section>
  <section class="blok"><h2>Varnostna kopija</h2><p class="sec">Kopijo lahko pozneje uvoziš v aplikacijo. Uvoz doda manjkajoče zapise in ne izbriše obstoječih.</p><button class="gumb" id="ko" ${n ? '' : 'disabled'}>Shrani kopijo</button><button class="gumb" id="uv">Uvozi kopijo</button><input type="file" id="dat" accept=".json,.csv,application/json,text/csv" hidden></section>
  <section class="blok"><h2>Konec sezone</h2><p class="sec">Izbriše vse zapise in začne nov, prazen dnevnik.</p><button class="gumb obrob" data-h="izprazni" ${n ? '' : 'disabled'}>Izprazni dnevnik …</button></section>`;
  kaziSin(); $('#iz').onclick = izvozi;
  if (vloga === 'bralec') { vista.querySelectorAll('.blok:not(#sinb)').forEach((b, i) => i && b.remove()); return; }
  $('#ko').onclick = kopija; $('#uv').onclick = () => $('#dat').click();
  $('#dat').onchange = async q => {
    const f = q.target.files[0]; if (!f) return;
    try { const n0 = D.ziv(zapisi).length; zapisi = D.obnovi(zapisi, D.preberi(beriDat(await f.text())), utc()); const ok = shrani(), n1 = D.ziv(zapisi).length; risi(); toast(!ok ? SLABO : n1 > n0 ? `Dodano: ${ko(n1 - n0, 'p')}.` : 'Datoteka je uvožena, novih zapisov ni.'); } catch (x) { console.warn(x); toast('Te datoteke ne prepoznam. Izberi kopijo dnevnika (.json) ali preglednico (.csv).'); } q.target.value = '';
  };
};
P.izprazni = (_, k = 1) => {
  const n = D.ziv(zapisi).length; if (!n) return zamenjaj('podatki');
  vrhStrani('Izprazni dnevnik', 'podatki');
  const nap = q => { P.izprazni('', q); scrollTo(0, 0); };
  if (k === 1) {
    vista.innerHTML = `${koraki(1, 3)}<h2 style="margin-bottom:8px">Najprej izvozi podatke</h2><p style="margin-bottom:16px">Po izbrisu bodo ostali samo v izvoženi datoteki.</p><div class="gumbi"><button class="gumb glavni" id="iz">Izvozi v preglednico</button></div><label class="kljuk" for="im"><input type="checkbox" id="im"> Datoteko sem odprl in vsebuje moje podatke</label><div class="gumbi"><button class="gumb glavni" id="na" disabled>Naprej</button><button class="gumb" id="ne">Prekliči</button></div>`;
    $('#iz').onclick = izvozi; $('#im').onchange = () => ($('#na').disabled = !$('#im').checked); $('#na').onclick = () => nap(2);
  } else if (k === 2) {
    const S = D.statistika(zapisi);
    vista.innerHTML = `${koraki(2, 3)}<h2 style="margin-bottom:12px">To bo izbrisano</h2><dl class="zapis"><div><dt>Zapisi</dt><dd>${st(n)}</dd></div><div><dt>Dnevi na smučeh</dt><dd>${st(S.dni)}</dd></div><div><dt>Zavoji</dt><dd>${st(S.zavoji)}</dd></div></dl><div class="gumbi"><button class="gumb glavni" id="na">Naprej</button><button class="gumb" id="ne">Prekliči</button></div>`;
    $('#na').onclick = () => nap(3);
  } else {
    vista.innerHTML = `${koraki(3, 3)}<div class="polje"><label for="be">Za potrditev vpiši IZBRIŠI</label><input class="vnos" id="be" autocomplete="off" autocapitalize="characters"></div><p style="margin-bottom:16px">Tega ni mogoče razveljaviti.</p><div class="gumbi"><button class="gumb rdec" id="na" disabled>Izbriši ${ko(n, 'p')}</button><button class="gumb" id="ne">Prekliči</button></div>`;
    $('#be').oninput = () => ($('#na').disabled = !['IZBRIŠI', 'IZBRISI'].includes($('#be').value.trim().toLocaleUpperCase('sl')));
    $('#na').onclick = () => { const z = utc(); zapisi = zapisi.map(r => ({ id: r.id, d: r.d, disc: r.disc, kraj: '', ts: r.ts, razd: '', zav: null, voz: null, sneg: '', vreme: [], nakl: [], spr: [], upd: z, del: z })); shrani(); zamenjaj('domov'); toast('Dnevnik je prazen.'); };
  }
  $('#ne').onclick = () => glava.querySelector('button').click();
};

/* sinhronizacija (sync.js) */
self.Aplikacija = { zapisi: () => zapisi, nastavi: z => { zapisi = z; const ok = shrani(true); osveziPogled(); return ok; }, stanje: () => kaziSin(), vloga: v => { if (v === vloga) return; vloga = v; risi(); } };
function osveziPogled() { if (/^(vnos|uredi|brisi|izprazni)/.test(pot())) return; const y = scrollY; risi(); scrollTo(0, y); }
function kaziSin() {
  const S = self.Sinhro, m = $('#sin'), b = $('#sinb'); if (!self.FB_CONFIG) return;
  const s = S ? S.stanje : 'cakam', n = S ? S.caka : 0;
  const T = { cakam: 'Preverjam …', odjavljen: 'Sinhronizacija ni vklopljena.', drug: 'Na tej napravi je dnevnik povezan z drugim računom Google.', tece: 'Sinhroniziram …', ok: S && S.ob ? `Sinhronizirano ${S.ob.slice(0, 10) === D.iso(new Date()) ? 'ob' : D.datum(S.ob.slice(0, 10)) + ' ob'} ${S.ob.slice(11, 16)}` : 'Sinhronizirano', brez: n ? `Ni povezave. Čaka na pošiljanje: ${ko(n, 'p')}.` : 'Ni povezave, vse je shranjeno na tej napravi.', zavrnjen: 'Ta račun nima dovoljenja za sinhronizacijo.', shramba: 'Na napravi ni dovolj prostora.', napaka: 'Sinhronizacija ni uspela, poskusil bom znova.' };
  if (m) m.textContent = !vloga ? '' : (vloga === 'bralec' ? 'Samo za ogled. ' : '') + T[s];
  if (!b) return;
  const prijava = !APP.skupni ? '<p class="sec">Prijavi se z istim računom na telefonu in računalniku. Zapisi se bodo uskladili sami.</p><button class="gumb glavni" id="sp">Prijava z Google</button>'
    : `<form id="pf"><div class="polje"><label for="pm">E-pošta</label><input class="vnos" id="pm" type="email" autocomplete="username" autocapitalize="none" required></div><div class="polje"><label for="pg">Geslo</label><input class="vnos" id="pg" type="password" autocomplete="current-password" required></div><button class="gumb glavni">Prijava</button><button type="button" class="povez" id="pz">Pozabljeno geslo</button></form><button class="gumb" id="sp">Prijava z Google</button>`;
  if (b.querySelector('#pf') && !S?.email && s !== 'cakam') return; // ne pobriši vpisanega
  b.innerHTML = `<h2>${vloga ? 'Sinhronizacija' : 'Prijava'}</h2><p class="sec">${vloga === 'bralec' ? 'Samo za ogled. ' : ''}${!vloga && s === 'odjavljen' ? 'Prijava je potrebna samo prvič.' : e(T[s])}${S?.email ? '<br>' + e(S.email) : ''}</p>${!S || s === 'cakam' ? '' : S.email ? '<button class="gumb glavni" id="sz">Sinhroniziraj zdaj</button><button class="gumb" id="so">Odjava</button>' : prijava}`;
  if ($('#sz')) { $('#sz').onclick = S.zdaj; $('#so').onclick = S.odjava; }
  if ($('#sp')) $('#sp').onclick = async () => { const x = await S.prijava(); if (x) toast(x); };
  if ($('#pf')) {
    $('#pf').onsubmit = async q => { q.preventDefault(); const g = q.submitter || $('#pf button'); g.disabled = true; const x = await S.geslo($('#pm').value.trim(), $('#pg').value); g.disabled = false; if (x) toast(x); };
    $('#pz').onclick = async () => toast(await S.pozabljeno($('#pm').value.trim()));
  }
}

/* usmerjanje */
const lega = {}; let prej = '';
function risi() {
  const h = pot(), m = h.match(/^(zapis|uredi|brisi)-([\w-]+)$/), k0 = m ? m[1] : P[h] && !/^(zapis|uredi|brisi)$/.test(h) ? h : 'domov', k = !vloga || (vloga === 'bralec' && /^(vnos|uredi|brisi|izprazni)$/.test(k0)) ? 'domov' : k0;
  document.body.classList.toggle('dom', k === 'domov'); vista.className = /^(grafi|baza)$/.test(k) ? '' : 'ozko';
  document.title = APP.ime; P[k](m ? m[2] : ''); scrollTo(0, h === 'baza' ? lega.baza || 0 : 0); prej = pot();
}
addEventListener('scroll', () => { if (pot() === 'baza' && prej === 'baza') lega.baza = scrollY; }, { passive: true });
addEventListener('hashchange', () => { const h = pot(); sklad[sklad.length - 2] === h ? sklad.pop() : sklad.push(h); risi(); });
document.addEventListener('click', q => {
  const b = q.target.closest('[data-h]'); if (!b || b.disabled) return;
  if (b.parentNode === glava) { sklad[sklad.length - 2] === b.dataset.h ? history.back() : zamenjaj(b.dataset.h); return; }
  if (b.dataset.h === 'baza') lega.baza = 0;
  pojdi(b.dataset.h);
});
sklad.push(pot());
risi();
if (!PRED && 'serviceWorker' in navigator) {
  /* nova različica: stran se osveži sama, razen med vnosom */
  if (navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => { if (!/^(vnos|uredi|brisi|izprazni)/.test(pot())) location.reload(); });
  navigator.serviceWorker.register('sw.js');
}
}
